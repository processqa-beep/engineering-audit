'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Settings,
  HardDrive,
  Check,
  RefreshCw,
  Send,
  AlertCircle,
  Mail,
  Users,
  UserPlus,
  Edit2,
  Trash2,
  Search,
  Filter,
  ToggleLeft,
  ToggleRight,
  X,
  UserCheck,
  Shield,
  Building,
  AtSign,
  Tag,
  Clock,
  Database,
  ExternalLink,
  Copy,
  Image as ImageIcon,
} from 'lucide-react';
import { StorageEngine } from '../lib/storageEngine';
import { SupabaseBackendClient } from '../lib/supabaseBackend';
import { DigestSettingsPanel } from './DigestSettingsPanel';
import { SystemSettings, Employee, UserRole, EmailParticipationType, FprEntry, AuthUser } from '../lib/types';

const DEPARTMENTS = [
  'Instrumentation',
  'Maintenance',
  'Electrical',
  'Production',
  'Quality',
  'Utilities',
  'EHS / Safety',
  'Process QA',
  'Engineering',
  'Stores & Spares',
];

const ROLES: UserRole[] = ['Admin', 'Engineering', 'QA', 'Auditor', 'Viewer'];

const SECTIONS = [
  { id: 'ALL', name: 'All Sections (Entire Plant)' },
  { id: 'GR', name: 'Grinding Section' },
  { id: 'RO', name: 'Robot Section' },
  { id: 'WS', name: 'Washing Section' },
  { id: 'TP', name: 'Tempering Section' },
  { id: 'CT', name: 'Cutting Section' },
  { id: 'AN', name: 'Annealing Section' },
  { id: 'PK', name: 'Packing Section' },
  { id: 'UT', name: 'Utilities Section' },
];

// ──────────────────────────────────────────────────────────────────────────────
// ADD / EDIT USER MODAL
// ──────────────────────────────────────────────────────────────────────────────
interface UserModalProps {
  user: Partial<Employee> | null;
  onClose: () => void;
  onSave: (user: Partial<Employee>) => void;
}

const UserModal: React.FC<UserModalProps> = ({ user, onClose, onSave }) => {
  const isEditing = !!user?.id;
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [role, setRole] = useState<UserRole>(user?.role || 'Auditor');
  const [department, setDepartment] = useState(user?.department || 'Process QA');
  const [customDept, setCustomDept] = useState('');
  const [emailParticipation, setEmailParticipation] = useState<EmailParticipationType>(user?.emailParticipation || 'TO');
  const [sectionScope, setSectionScope] = useState(user?.sectionScope || 'ALL');
  const [triggerOn, setTriggerOn] = useState<'ANY_NG' | 'CRITICAL_ONLY' | 'ALL_AUDITS'>(user?.triggerOn || 'ANY_NG');
  const [active, setActive] = useState(user?.active !== false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      alert('Please enter a user name.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      alert('Please enter a valid email address.');
      return;
    }

    const finalDept = department === 'CUSTOM' ? (customDept.trim() || 'General') : department;

    onSave({
      id: user?.id,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role,
      department: finalDept,
      emailParticipation,
      sectionScope,
      triggerOn,
      active,
    });
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl w-full max-w-xl shadow-2xl border border-slate-200 overflow-hidden animate-fade-in my-8">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-700 via-indigo-600 to-indigo-800 px-6 py-5 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center shadow-inner">
              <UserCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm tracking-wide">
                {isEditing ? 'EDIT USER & EMAIL ROUTING' : 'ADD NEW USER & ASSIGN ROLES'}
              </h3>
              <p className="text-[11px] text-indigo-200 font-medium">
                Configure role permissions, department, and alert notification participation.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-white/20 transition text-white/80 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Full Name */}
            <div className="space-y-1">
              <label className="font-bold text-slate-700 flex items-center space-x-1">
                <UserCheck className="w-3.5 h-3.5 text-indigo-600" />
                <span>Full Name *</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Mehul Chikhaliya"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 font-semibold focus:border-indigo-500 focus:outline-none"
              />
            </div>

            {/* Email Address */}
            <div className="space-y-1">
              <label className="font-bold text-slate-700 flex items-center space-x-1">
                <AtSign className="w-3.5 h-3.5 text-indigo-600" />
                <span>Email Address *</span>
              </label>
              <input
                type="email"
                required
                placeholder="e.g. mehul.chikhaliya@borosil.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 font-semibold focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Role */}
            <div className="space-y-1">
              <label className="font-bold text-slate-700 flex items-center space-x-1">
                <Shield className="w-3.5 h-3.5 text-indigo-600" />
                <span>System Role *</span>
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 font-semibold focus:border-indigo-500 focus:outline-none"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>

            {/* Department */}
            <div className="space-y-1">
              <label className="font-bold text-slate-700 flex items-center space-x-1">
                <Building className="w-3.5 h-3.5 text-indigo-600" />
                <span>Department *</span>
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 font-semibold focus:border-indigo-500 focus:outline-none"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
                <option value="CUSTOM">+ Other Department</option>
              </select>
            </div>
          </div>

          {department === 'CUSTOM' && (
            <div className="space-y-1 animate-fade-in">
              <label className="font-bold text-slate-700">Enter Custom Department Name</label>
              <input
                type="text"
                placeholder="e.g. Automation & Instrumentation"
                value={customDept}
                onChange={(e) => setCustomDept(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 font-semibold focus:border-indigo-500 focus:outline-none"
              />
            </div>
          )}

          {/* Email Assignment & Routing Scope */}
          <div className="p-4 bg-indigo-50/70 border border-indigo-200 rounded-2xl space-y-3">
            <h4 className="font-extrabold text-indigo-900 text-xs flex items-center space-x-1.5">
              <Mail className="w-4 h-4 text-indigo-600" />
              <span>Deviation Alert Email Routing (TO / CC Participation)</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Participation Type */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block text-[11px]">Email Participation</label>
                <select
                  value={emailParticipation}
                  onChange={(e) => setEmailParticipation(e.target.value as EmailParticipationType)}
                  className="w-full bg-white border border-indigo-200 rounded-xl px-3 py-2 font-bold focus:border-indigo-500 focus:outline-none text-xs"
                >
                  <option value="TO">TO (Action Owner)</option>
                  <option value="CC">CC (Notification Copy)</option>
                  <option value="NONE">NONE (No Emails)</option>
                </select>
              </div>

              {/* Section Scope */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block text-[11px]">Section Scope</label>
                <select
                  value={sectionScope}
                  onChange={(e) => setSectionScope(e.target.value)}
                  className="w-full bg-white border border-indigo-200 rounded-xl px-3 py-2 font-bold focus:border-indigo-500 focus:outline-none text-xs"
                >
                  {SECTIONS.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              {/* Trigger Condition */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block text-[11px]">Alert Condition</label>
                <select
                  value={triggerOn}
                  onChange={(e) => setTriggerOn(e.target.value as any)}
                  className="w-full bg-white border border-indigo-200 rounded-xl px-3 py-2 font-bold focus:border-indigo-500 focus:outline-none text-xs"
                >
                  <option value="ANY_NG">Any NG Finding</option>
                  <option value="CRITICAL_ONLY">Critical Deviations Only</option>
                  <option value="ALL_AUDITS">All Audits</option>
                </select>
              </div>
            </div>
          </div>

          {/* Active Toggle */}
          <div className="flex items-center justify-between pt-1">
            <div>
              <p className="font-extrabold text-slate-800 text-xs">User Account Status</p>
              <p className="text-[11px] text-slate-500">Active users can perform audits and receive configured email alerts.</p>
            </div>
            <button
              type="button"
              onClick={() => setActive(!active)}
              className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition ${
                active
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                  : 'bg-slate-100 text-slate-600 border border-slate-200'
              }`}
            >
              {active ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
              <span>{active ? 'Active' : 'Inactive'}</span>
            </button>
          </div>

          {/* Modal Footer */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-xs shadow-md transition flex items-center space-x-1.5"
            >
              <Check className="w-4 h-4" />
              <span>{isEditing ? 'Update User' : 'Add User'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};

// ──────────────────────────────────────────────────────────────────────────────
// FPR ADD / EDIT MODAL
// ──────────────────────────────────────────────────────────────────────────────
interface FprModalProps {
  entry: Partial<FprEntry> | null;
  sections: { id: string; name: string }[];
  departments: string[];
  lines: { id: string; name: string; sectionId: string }[];
  onClose: () => void;
  onSave: (entry: Partial<FprEntry>) => void;
}

const FprModal: React.FC<FprModalProps> = ({ entry, sections, departments, lines, onClose, onSave }) => {
  const [dept, setDept] = useState(entry?.department || 'Maintenance');
  const [sectionId, setSectionId] = useState(entry?.sectionId || 'ALL');
  const [lineId, setLineId] = useState(entry?.lineId || 'ALL');
  const [fprName, setFprName] = useState(entry?.fprName || '');
  const [fprEmail, setFprEmail] = useState(entry?.fprEmail || '');
  const [hodName, setHodName] = useState(entry?.hodName || '');
  const [hodEmail, setHodEmail] = useState(entry?.hodEmail || '');

  // Filter lines by selected section
  const filteredLines = sectionId === 'ALL'
    ? lines
    : lines.filter((l) => l.sectionId === sectionId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fprName.trim() || !fprEmail.trim()) {
      alert('FPR Person name and email are required.');
      return;
    }

    // Clean comma-separated FPR emails (if multiple)
    const cleanedFprEmails = fprEmail
      .split(',')
      .map((em) => em.trim().toLowerCase())
      .filter(Boolean)
      .join(', ');

    // Clean comma-separated HOD / CC emails
    const cleanedHodEmails = hodEmail
      .split(',')
      .map((em) => em.trim().toLowerCase())
      .filter(Boolean)
      .join(', ');

    onSave({
      id: entry?.id,
      department: dept,
      sectionId,
      lineId,
      fprName: fprName.trim(),
      fprEmail: cleanedFprEmails,
      hodName: hodName.trim(),
      hodEmail: cleanedHodEmails,
      active: entry?.active !== false,
    });
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl border border-slate-200 overflow-hidden animate-fade-in">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-700 to-indigo-600 px-6 py-4 text-white flex items-center justify-between">
          <div>
            <h3 className="font-extrabold text-sm tracking-wide flex items-center space-x-2">
              <Mail className="w-4 h-4" />
              <span>{entry?.id ? 'EDIT FPR ASSIGNMENT' : 'ADD FPR ASSIGNMENT'}</span>
            </h3>
            <p className="text-[11px] text-indigo-200 mt-0.5">Map Department × Section × Line to responsible person and HOD CC.</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-white/20 transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Row 1: Dept + Section + Line */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Department <span className="text-rose-500">*</span></label>
              <select
                value={dept}
                onChange={(e) => setDept(e.target.value)}
                className="w-full bg-white border border-indigo-200 rounded-xl px-3 py-2 text-xs font-bold focus:border-indigo-500 focus:outline-none"
              >
                {departments.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Section</label>
              <select
                value={sectionId}
                onChange={(e) => { setSectionId(e.target.value); setLineId('ALL'); }}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold focus:border-indigo-500 focus:outline-none"
              >
                <option value="ALL">All Sections</option>
                {sections.filter((s) => s.id !== 'ALL').map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Line</label>
              <select
                value={lineId}
                onChange={(e) => setLineId(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold focus:border-indigo-500 focus:outline-none"
              >
                <option value="ALL">All Lines</option>
                {filteredLines.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </div>
          </div>

          {/* Divider */}
          <div className="border-t border-slate-100 pt-3">
            <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-3">FPR Person — Will receive email directly (TO)</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">FPR Name <span className="text-rose-500">*</span></label>
                <input
                  type="text"
                  placeholder="e.g. Ravi Kumar"
                  value={fprName}
                  onChange={(e) => setFprName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold focus:border-indigo-500 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">FPR Email <span className="text-rose-500">*</span></label>
                <input
                  type="text"
                  placeholder="ravi.kumar@borosil.com"
                  value={fprEmail}
                  onChange={(e) => setFprEmail(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono font-semibold focus:border-indigo-500 focus:outline-none"
                  required
                />
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3">
            <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-3">HOD / Process Owner — Will receive CC copy (Multiple emails supported with comma ",")</p>
            <div className="grid grid-cols-1 gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 block mb-1">HOD / Process Owner Name(s)</label>
                  <input
                    type="text"
                    placeholder="e.g. Mehul Chikhaliya, Quality Head"
                    value={hodName}
                    onChange={(e) => setHodName(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-700 block mb-1">
                    HOD CC Email(s) <span className="text-indigo-600 font-bold">(comma separated)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="mehul.chikhaliya@borosil.com, hod2@borosil.com"
                    value={hodEmail}
                    onChange={(e) => setHodEmail(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono font-semibold focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
              <p className="text-[10px] text-slate-500 font-medium">
                💡 Tip: You can enter multiple HOD/Manager email addresses separated by commas (e.g. <code className="bg-slate-100 px-1 py-0.5 rounded text-indigo-700">hod1@borosil.com, hod2@borosil.com</code>).
              </p>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-xs shadow-md transition flex items-center space-x-1.5"
            >
              <Check className="w-4 h-4" />
              <span>{entry?.id ? 'Update Assignment' : 'Add Assignment'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};


interface SettingsViewProps {
  currentUser?: AuthUser | null;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ currentUser }) => {
  const [settings, setSettings] = useState<SystemSettings>(() => StorageEngine.getSettings());
  const [employees, setEmployees] = useState<Employee[]>(() => StorageEngine.getEmployees());

  // User Management Modal & Filters
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<Partial<Employee> | null>(null);
  const [userSearch, setUserSearch] = useState('');
  const [filterRole, setFilterRole] = useState('ALL');
  const [filterDepartment, setFilterDepartment] = useState('ALL');
  const [filterParticipation, setFilterParticipation] = useState('ALL');

  const [savedMessage, setSavedMessage] = useState<string>('');

  // Supabase Integration & Storage Monitor (Admin Only)
  const isStrictAdmin = currentUser?.role === 'Admin';
  const [supabaseTest, setSupabaseTest] = useState<{ testing: boolean; message?: string; error?: string } | null>(null);
  const [supabaseSyncing, setSupabaseSyncing] = useState(false);
  const [dbStatus, setDbStatus] = useState<Awaited<ReturnType<typeof SupabaseBackendClient.fetchDbStatus>> | null>(null);
  const [loadingDbStatus, setLoadingDbStatus] = useState<boolean>(false);

  const handleFetchDbStatus = async () => {
    if (!isStrictAdmin) return;
    setLoadingDbStatus(true);
    try {
      const res = await SupabaseBackendClient.fetchDbStatus();
      setDbStatus(res);
    } finally {
      setLoadingDbStatus(false);
    }
  };

  const handleTestSupabase = async () => {
    setSupabaseTest({ testing: true });
    const res = await SupabaseBackendClient.ping();
    if (res.success) {
      setSupabaseTest({ testing: false, message: res.message });
    } else {
      setSupabaseTest({ testing: false, error: res.message });
    }
  };

  const handleSyncAllToSupabase = async () => {
    setSupabaseSyncing(true);
    try {
      const allCheckpoints = StorageEngine.getCheckpoints();
      const allEmployees = StorageEngine.getEmployees();
      const allFpr = StorageEngine.getFprMatrix();
      const plantStructure = {
        sections: StorageEngine.getSections(),
        subSections: StorageEngine.getSubSections(),
        lines: StorageEngine.getLines(),
        equipment: StorageEngine.getEquipment(),
      };

      if (
        allCheckpoints.length === 0 &&
        allFpr.length === 0 &&
        allEmployees.length === 0 &&
        plantStructure.sections.length === 0
      ) {
        alert('Notice: No checkpoints, FPR entries, plant structure, or users found in local storage to push.');
        return;
      }

      if (allCheckpoints.length > 0) await SupabaseBackendClient.saveCheckpoints(allCheckpoints);
      if (allEmployees.length > 0) await SupabaseBackendClient.saveEmployees(allEmployees);
      if (allFpr.length > 0) await SupabaseBackendClient.saveFprMatrix(allFpr);
      if (plantStructure.sections.length > 0) await SupabaseBackendClient.savePlantStructure(plantStructure);

      const msg = `✓ Successfully saved to Supabase: ${allCheckpoints.length} checkpoints, ${plantStructure.sections.length} sections (${plantStructure.lines.length} lines), ${allFpr.length} FPR assignments, ${allEmployees.length} users!`;
      setSavedMessage(msg);
      alert(msg);
      setTimeout(() => setSavedMessage(''), 5000);
    } catch (err: any) {
      alert(`Push to Supabase failed: ${err.message}`);
    } finally {
      setSupabaseSyncing(false);
    }
  };

  // FPR Matrix
  const [fprMatrix, setFprMatrix] = useState<FprEntry[]>(() => StorageEngine.getFprMatrix());
  const [showFprForm, setShowFprForm] = useState(false);
  const [editingFpr, setEditingFpr] = useState<Partial<FprEntry> | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const handleRefreshAll = async () => {
    setRefreshing(true);
    try {
      const [fprData, empData] = await Promise.all([
        SupabaseBackendClient.fetchFprMatrix(),
        SupabaseBackendClient.fetchEmployees(),
      ]);
      if (fprData && fprData.length > 0) setFprMatrix(fprData);
      if (empData && empData.length > 0) setEmployees(empData);
      setSavedMessage('Synced latest team members & FPR matrix from Supabase.');
      setTimeout(() => setSavedMessage(''), 3000);
    } catch (_) {
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    handleRefreshAll();
    SupabaseBackendClient.fetchPlantStructure().catch(() => {});
    if (isStrictAdmin) {
      handleFetchDbStatus().catch(() => {});
    }
  }, []);

  const handleSaveFprEntry = (entry: Partial<FprEntry>) => {
    const now = new Date().toISOString();
    let updated: FprEntry[];
    if (entry.id) {
      updated = fprMatrix.map((e) =>
        e.id === entry.id ? { ...e, ...entry, updatedAt: now } as FprEntry : e
      );
    } else {
      const newEntry: FprEntry = {
        id: `FPR-${Date.now()}`,
        department: entry.department || 'Maintenance',
        sectionId: entry.sectionId || 'ALL',
        lineId: entry.lineId || 'ALL',
        fprName: entry.fprName || '',
        fprEmail: entry.fprEmail || '',
        hodName: entry.hodName || '',
        hodEmail: entry.hodEmail || '',
        active: true,
        updatedAt: now,
      };
      updated = [newEntry, ...fprMatrix];
    }
    setFprMatrix(updated);
    StorageEngine.saveFprMatrix(updated);
    SupabaseBackendClient.saveFprMatrix(updated).catch((err) => console.warn('Supabase FPR save notice:', err));
    setShowFprForm(false);
    setEditingFpr(null);
    setSavedMessage('FPR Matrix updated & saved to Supabase.');
    setTimeout(() => setSavedMessage(''), 3000);
  };

  const handleDeleteFpr = async (id: string) => {
    if (!confirm('Remove this FPR assignment?')) return;
    const updated = fprMatrix.filter((e) => e.id !== id);
    setFprMatrix(updated);
    StorageEngine.saveFprMatrix(updated);
    try {
      await SupabaseBackendClient.deleteFpr(id);
      await SupabaseBackendClient.saveFprMatrix(updated);
    } catch (err) {
      console.warn('Supabase FPR delete notice:', err);
    }
    setSavedMessage('FPR assignment removed permanently.');
    setTimeout(() => setSavedMessage(''), 3000);
  };

  const handleToggleFprActive = (id: string) => {
    const updated = fprMatrix.map((e) =>
      e.id === id ? { ...e, active: !e.active, updatedAt: new Date().toISOString() } : e
    );
    setFprMatrix(updated);
    StorageEngine.saveFprMatrix(updated);
    SupabaseBackendClient.saveFprMatrix(updated).catch((err) => console.warn('Supabase FPR save notice:', err));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    StorageEngine.saveSettings(settings);
    setSavedMessage('Settings successfully saved to local browser storage.');
    setTimeout(() => setSavedMessage(''), 4000);
  };

  const handleResetDemo = () => {
    if (confirm('Are you sure you want to reset all data back to DEMO state? Any unsaved local edits will be replaced.')) {
      StorageEngine.initializeDemoData(true);
      window.location.reload();
    }
  };

  const handleOpenAddUser = () => {
    setEditingUser({
      name: '',
      email: '',
      role: 'Auditor',
      department: 'Process QA',
      emailParticipation: 'TO',
      sectionScope: 'ALL',
      triggerOn: 'ANY_NG',
      active: true,
    });
    setIsUserModalOpen(true);
  };

  const handleOpenEditUser = (emp: Employee) => {
    setEditingUser(emp);
    setIsUserModalOpen(true);
  };

  const handleSaveUser = (userData: Partial<Employee>) => {
    const now = new Date().toISOString();
    let updatedList: Employee[];

    if (userData.id) {
      // Edit existing or Approve pending
      updatedList = employees.map((emp) =>
        emp.id === userData.id
          ? ({
              ...emp,
              ...userData,
              status: 'Approved',
              approvedAt: emp.approvedAt || now,
              approvedBy: 'Admin',
              updatedAt: now,
            } as Employee)
          : emp
      );
    } else {
      // Add new
      const newEmp: Employee = {
        id: `EMP-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
        name: userData.name || 'User',
        email: userData.email || '',
        role: userData.role || 'Auditor',
        department: userData.department || 'Process QA',
        emailParticipation: userData.emailParticipation || 'TO',
        sectionScope: userData.sectionScope || 'ALL',
        triggerOn: userData.triggerOn || 'ANY_NG',
        status: 'Approved',
        active: userData.active !== false,
        createdAt: now,
        approvedAt: now,
        approvedBy: 'Admin',
        updatedAt: now,
      };
      updatedList = [newEmp, ...employees];
    }

    setEmployees(updatedList);
    StorageEngine.saveEmployees(updatedList);
    SupabaseBackendClient.saveEmployees(updatedList).catch((err) => console.warn('Supabase Employees save notice:', err));

    // If this was approving a user, send welcome / approval email
    if (userData.email) {
      fetch('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: userData.email,
          cc: 'mehul.chikhaliya@borosil.com',
          subject: `[Approved] Borosil Engineering Audit Portal Access Granted`,
          customHtml: `
            <!DOCTYPE html>
            <html>
            <head>
              <style>
                body { font-family: Calibri, Arial, sans-serif; font-size: 14px; color: #1e293b; line-height: 1.5; padding: 20px; }
                .card { background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 20px; max-width: 600px; }
                .btn { display: inline-block; background-color: #059669; color: #ffffff !important; padding: 10px 22px; text-decoration: none; border-radius: 6px; font-weight: bold; margin-top: 15px; }
              </style>
            </head>
            <body>
              <div class="card">
                <h3 style="margin-top: 0; color: #065f46;">Access Request Approved ✓</h3>
                <p>Dear ${userData.name || 'Team Member'},</p>
                <p>Your access request for the <strong>Borosil Plant Engineering Audit Portal</strong> has been approved by the Administrator.</p>
                <ul>
                  <li><strong>Assigned Role:</strong> ${userData.role || 'Auditor'}</li>
                  <li><strong>Department:</strong> ${userData.department || 'Process QA'}</li>
                  <li><strong>Login Email:</strong> ${userData.email}</li>
                </ul>
                <p>You can now sign in with your password to start using the portal:</p>
                <p>
                  <a href="https://brl-engineering-audit.vercel.app/" class="btn" style="color: #ffffff !important;">
                    Sign In to Engineering Audit Portal →
                  </a>
                </p>
                <p style="color: #64748b; font-size: 12px; margin-top: 25px;">
                  Borosil Renewables Ltd. • Engineering Audit System
                </p>
              </div>
            </body>
            </html>
          `,
        }),
      }).catch((err) => console.warn('Welcome email error:', err));
    }

    setIsUserModalOpen(false);
    setEditingUser(null);
    setSavedMessage(`User "${userData.name}" successfully approved and saved to Supabase.`);
    setTimeout(() => setSavedMessage(''), 4000);
  };

  const handleRejectUser = async (emp: Employee) => {
    if (!confirm(`Reject access request for "${emp.name}" (${emp.email})?`)) return;
    StorageEngine.rejectUser(emp.id);
    const updated = employees.map((e) => (e.id === emp.id ? { ...e, status: 'Rejected' as any } : e));
    setEmployees(updated);
    try {
      await SupabaseBackendClient.rejectUser(emp.id);
      await SupabaseBackendClient.saveEmployees(updated);
    } catch (err) {
      console.warn('Supabase reject save error:', err);
    }
    setSavedMessage(`Access request for "${emp.name}" rejected.`);
    setTimeout(() => setSavedMessage(''), 4000);
  };

  const handleDeleteUser = async (emp: Employee) => {
    if (!confirm(`Are you sure you want to delete user "${emp.name}" (${emp.email})?`)) return;
    const updatedList = employees.filter((e) => e.id !== emp.id);
    setEmployees(updatedList);
    StorageEngine.saveEmployees(updatedList);
    try {
      await SupabaseBackendClient.deleteEmployee(emp.id);
      await SupabaseBackendClient.saveEmployees(updatedList);
    } catch (err) {
      console.warn('Supabase delete user error:', err);
    }
    setSavedMessage(`User "${emp.name}" removed.`);
    setTimeout(() => setSavedMessage(''), 4000);
  };

  const handleToggleActive = (emp: Employee) => {
    const updatedList = employees.map((e) =>
      e.id === emp.id ? { ...e, active: !e.active, updatedAt: new Date().toISOString() } : e
    );
    setEmployees(updatedList);
    StorageEngine.saveEmployees(updatedList);
  };



  // Filtered Users list (Approved team members)
  const filteredEmployees = employees.filter((emp) => {
    if (emp.status === 'Pending') return false;
    const q = userSearch.toLowerCase().trim();
    if (filterRole !== 'ALL' && emp.role !== filterRole) return false;
    if (filterDepartment !== 'ALL' && emp.department !== filterDepartment) return false;
    if (filterParticipation !== 'ALL' && (emp.emailParticipation || 'NONE') !== filterParticipation) return false;
    if (q) {
      return (
        emp.name.toLowerCase().includes(q) ||
        emp.email.toLowerCase().includes(q) ||
        emp.department.toLowerCase().includes(q) ||
        emp.role.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16 animate-fade-in font-sans">
      {/* Top Banner */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xl shadow-slate-300/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center space-x-2">
            <Settings className="w-5 h-5 text-indigo-600" />
            <span>SYSTEM SETTINGS &amp; USER MANAGEMENT</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1 font-semibold">
            Manage users, departments, roles, and automated deviation email routing (TO / CC).
          </p>
        </div>

        <button
          onClick={handleResetDemo}
          className="flex items-center space-x-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-2xl text-xs font-bold transition border border-slate-200"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Reset Sample Demo Data</span>
        </button>
      </div>

      {savedMessage && (
        <div className="p-4 bg-emerald-50 border border-emerald-300 text-emerald-800 rounded-2xl text-xs font-bold flex items-center space-x-2 animate-fade-in">
          <Check className="w-4 h-4 text-emerald-600" />
          <span>{savedMessage}</span>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* 0. OPEN POINTS DIGEST SCHEDULE & 15-DAY ESCALATION (OWNER ONLY)     */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      <DigestSettingsPanel currentUser={currentUser} />

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* 1. USER MANAGEMENT & EMAIL ROUTING TABLE */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xl shadow-slate-300/40 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-100">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 flex items-center space-x-2">
              <Users className="w-5 h-5 text-indigo-600" />
              <span>USER MANAGEMENT &amp; EMAIL ROUTING TABLE</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 font-semibold">
              Assign roles, departments, and specify who receives deviation emails as <strong>TO (Action Owner)</strong> or <strong>CC (Supervisor Copy)</strong>.
            </p>
          </div>

          <div className="flex items-center space-x-2 self-start sm:self-auto shrink-0">
            <button
              onClick={handleRefreshAll}
              disabled={refreshing}
              className="flex items-center space-x-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl font-bold text-xs transition border border-slate-200"
              title="Fetch latest team members & requests from cloud database"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-indigo-600' : ''}`} />
              <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
            </button>
            <button
              onClick={handleOpenAddUser}
              className="flex items-center space-x-1.5 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-extrabold text-xs shadow-md shadow-indigo-500/20 transition"
            >
              <UserPlus className="w-4 h-4" />
              <span>+ Add User</span>
            </button>
          </div>
        </div>

        {/* Pending Requests Alert Banner & List */}
        {(() => {
          const pending = employees.filter((e) => e.status === 'Pending');
          if (pending.length === 0) return null;

          return (
            <div className="p-5 bg-gradient-to-br from-amber-50 to-orange-50 border-2 border-amber-300 rounded-3xl space-y-3.5 shadow-sm animate-fade-in">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
                  <h4 className="font-extrabold text-slate-900 text-sm flex items-center space-x-2">
                    <span>Pending Portal Access Requests</span>
                    <span className="bg-amber-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                      {pending.length} Waiting Approval
                    </span>
                  </h4>
                </div>
                <span className="text-[11px] text-amber-800 font-semibold hidden sm:inline-block">
                  Assign a role in the portal so the user can sign in
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {pending.map((req) => (
                  <div
                    key={req.id}
                    className="bg-white p-4 rounded-2xl border border-amber-200 shadow-xs flex flex-col justify-between space-y-3"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-slate-900 text-xs">{req.name}</span>
                        <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-md">
                          {req.department}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono mt-0.5 flex items-center space-x-1">
                        <Mail className="w-3 h-3 text-slate-400" />
                        <span>{req.email}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-1">
                        Requested: {req.requestedAt ? new Date(req.requestedAt).toLocaleDateString() : 'Today'}
                      </div>
                    </div>

                    <div className="flex items-center space-x-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => handleOpenEditUser(req)}
                        className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold py-2 px-3 rounded-xl text-xs transition flex items-center justify-center space-x-1 shadow-sm"
                      >
                        <Shield className="w-3.5 h-3.5" />
                        <span>Approve &amp; Assign Role</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRejectUser(req)}
                        className="px-3 py-2 bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-600 font-bold rounded-xl text-xs transition border border-slate-200"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {/* Filters and Search */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 text-xs font-bold">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search user name, email, role, or department..."
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-2xl pl-9 pr-3.5 py-2 text-xs font-semibold focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Role Filter */}
            <div className="flex items-center space-x-1 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
              <Shield className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={filterRole}
                onChange={(e) => setFilterRole(e.target.value)}
                className="bg-transparent text-slate-700 font-bold focus:outline-none"
              >
                <option value="ALL">All Roles</option>
                {ROLES.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>

            {/* Department Filter */}
            <div className="flex items-center space-x-1 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
              <Building className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={filterDepartment}
                onChange={(e) => setFilterDepartment(e.target.value)}
                className="bg-transparent text-slate-700 font-bold focus:outline-none"
              >
                <option value="ALL">All Departments</option>
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            {/* Email Participation Filter */}
            <div className="flex items-center space-x-1 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
              <Mail className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={filterParticipation}
                onChange={(e) => setFilterParticipation(e.target.value)}
                className="bg-transparent text-slate-700 font-bold focus:outline-none"
              >
                <option value="ALL">All Email Roles</option>
                <option value="TO">TO (Action Owner)</option>
                <option value="CC">CC (Notification Copy)</option>
                <option value="NONE">NONE (No Emails)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Users Table */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100/90 text-slate-700 font-extrabold uppercase text-[10px] tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">User / Name &amp; Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Email Assignment</th>
                <th className="px-4 py-3">Section Scope</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400 font-semibold">
                    No users found matching the selected filters.
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp) => {
                  const part = emp.emailParticipation || 'NONE';
                  return (
                    <tr key={emp.id} className="hover:bg-slate-50/80 transition group">
                      <td className="px-4 py-3">
                        <div className="font-extrabold text-slate-900">{emp.name}</div>
                        <div className="text-[11px] text-slate-500 font-mono flex items-center space-x-1 mt-0.5">
                          <Mail className="w-3 h-3 text-slate-400" />
                          <span>{emp.email}</span>
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <span className={`inline-block px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold border ${
                          emp.role === 'Admin'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : emp.role === 'QA'
                            ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                            : emp.role === 'Engineering'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : emp.role === 'Auditor'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border-slate-300'
                        }`}>
                          {emp.role}
                        </span>
                      </td>

                      <td className="px-4 py-3 font-semibold text-slate-700">
                        {emp.department}
                      </td>

                      <td className="px-4 py-3">
                        {part === 'TO' && (
                          <span className="inline-flex items-center space-x-1 bg-blue-100 text-blue-800 border border-blue-200 px-2 py-0.5 rounded-md font-extrabold text-[10px]">
                            <span className="font-black">TO</span>
                            <span>(Action Owner)</span>
                          </span>
                        )}
                        {part === 'CC' && (
                          <span className="inline-flex items-center space-x-1 bg-purple-100 text-purple-800 border border-purple-200 px-2 py-0.5 rounded-md font-extrabold text-[10px]">
                            <span className="font-black">CC</span>
                            <span>(Copy / Lead)</span>
                          </span>
                        )}
                        {part === 'NONE' && (
                          <span className="inline-block bg-slate-100 text-slate-500 border border-slate-200 px-2 py-0.5 rounded-md font-semibold text-[10px]">
                            No Emails
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3 text-slate-600 font-semibold">
                        <span className="bg-slate-100 px-2 py-0.5 rounded text-[11px] border border-slate-200">
                          {emp.sectionScope === 'ALL' || !emp.sectionScope ? 'All Sections' : emp.sectionScope}
                        </span>
                      </td>

                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(emp)}
                          className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition ${
                            emp.active
                              ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                              : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                          }`}
                        >
                          {emp.active ? <Check className="w-3 h-3 text-emerald-700" /> : <X className="w-3 h-3 text-slate-400" />}
                          <span>{emp.active ? 'Active' : 'Inactive'}</span>
                        </button>
                      </td>

                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end space-x-1.5">
                          <button
                            onClick={() => handleOpenEditUser(emp)}
                            className="p-1.5 bg-slate-100 hover:bg-indigo-100 text-slate-600 hover:text-indigo-700 rounded-xl transition"
                            title="Edit User"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteUser(emp)}
                            className="p-1.5 bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-700 rounded-xl transition"
                            title="Delete User"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* 2. FPR RESPONSIBILITY MATRIX */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xl shadow-slate-300/40 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 flex items-center space-x-2">
              <Mail className="w-5 h-5 text-indigo-600" />
              <span>FPR RESPONSIBILITY MATRIX</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 font-semibold">
              Map <strong>Department × Section × Line</strong> → <strong>FPR Person (TO)</strong> + <strong>HOD CC</strong>.
              When an audit point is marked <span className="text-rose-600 font-bold">NG</span> and assigned to a dept, the FPR and HOD receive the email automatically.
            </p>
          </div>
          <button
            onClick={() => { setEditingFpr({}); setShowFprForm(true); }}
            className="flex items-center space-x-1.5 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-extrabold text-xs shadow-md shadow-indigo-500/20 transition shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            <span>+ Add FPR Assignment</span>
          </button>
        </div>

        {/* FPR Matrix Table */}
        {fprMatrix.length === 0 ? (
          <div className="text-center py-10 text-slate-400">
            <Mail className="w-10 h-10 mx-auto mb-2 text-slate-200" />
            <p className="font-bold text-sm">No FPR Assignments Yet</p>
            <p className="text-xs mt-1">Click <strong>+ Add FPR Assignment</strong> to configure department-wise email routing for deviations.</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-indigo-50 text-indigo-900 font-extrabold uppercase tracking-wider border-b border-indigo-100">
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Section</th>
                  <th className="px-4 py-3">Line</th>
                  <th className="px-4 py-3">FPR Person (TO)</th>
                  <th className="px-4 py-3">FPR Email</th>
                  <th className="px-4 py-3">HOD / CC Person</th>
                  <th className="px-4 py-3">CC Email</th>
                  <th className="px-4 py-3 text-center">Active</th>
                  <th className="px-4 py-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {fprMatrix.map((entry) => (
                  <tr key={entry.id} className={`hover:bg-slate-50 transition ${!entry.active ? 'opacity-50' : ''}`}>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      <span className="bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-lg text-[10px] font-extrabold">{entry.department}</span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-600">{entry.sectionId === 'ALL' ? '🏭 All Sections' : entry.sectionId}</td>
                    <td className="px-4 py-3 font-semibold text-slate-600">{entry.lineId === 'ALL' ? '🔁 All Lines' : entry.lineId}</td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{entry.fprName || '—'}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-indigo-700">
                      {entry.fprEmail ? (
                        <div className="space-y-0.5">
                          {entry.fprEmail.split(',').map((email, idx) => (
                            <div key={idx} className="truncate max-w-[180px]" title={email.trim()}>
                              {email.trim()}
                            </div>
                          ))}
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-700">{entry.hodName || '—'}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-amber-700">
                      {entry.hodEmail ? (
                        <div className="space-y-0.5">
                          {entry.hodEmail.split(',').map((email, idx) => (
                            <span
                              key={idx}
                              className="inline-block bg-amber-50 text-amber-800 border border-amber-200/80 px-1.5 py-0.5 rounded text-[10px] mr-1 mb-0.5 font-mono"
                              title={email.trim()}
                            >
                              {email.trim()}
                            </span>
                          ))}
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={() => handleToggleFprActive(entry.id)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition ${
                          entry.active ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' : 'bg-slate-100 text-slate-500 border border-slate-200'
                        }`}
                      >
                        {entry.active ? 'Active' : 'Off'}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center space-x-2">
                        <button
                          onClick={() => { setEditingFpr(entry); setShowFprForm(true); }}
                          className="p-1.5 rounded-lg hover:bg-indigo-50 text-slate-500 hover:text-indigo-600 transition"
                          title="Edit"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteFpr(entry.id)}
                          className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* FPR Legend */}
        <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-3 text-xs text-indigo-700 font-semibold">
          <p className="font-extrabold text-indigo-900 mb-1">📋 How it works:</p>
          <ul className="list-disc list-inside space-y-0.5 text-[11px]">
            <li>When an audit point is marked <strong>NG</strong>, the system looks up this matrix using <strong>Dept + Section + Line</strong>.</li>
            <li><strong>FPR Person</strong> receives a direct action email (TO) to fix the deviation.</li>
            <li><strong>HOD/CC</strong> receives a copy for awareness and oversight.</li>
            <li>Use <strong>ALL</strong> in Section/Line to apply to the whole plant or entire section.</li>
          </ul>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* 3. CLOUD DATABASE (SUPABASE) LIVE SYNC */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xl shadow-slate-300/40 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-100">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 flex items-center space-x-2">
              <Database className="w-5 h-5 text-indigo-600" />
              <span>CLOUD DATABASE (SUPABASE) LIVE SYNC</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 font-semibold">
              Connects all devices &amp; Incognito sessions via Server Proxy. Keep your database active to ensure real-time sharing.
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={handleTestSupabase}
              disabled={supabaseTest?.testing}
              className="flex items-center space-x-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition border border-slate-200 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${supabaseTest?.testing ? 'animate-spin' : ''}`} />
              <span>{supabaseTest?.testing ? 'Testing...' : 'Test Cloud Status'}</span>
            </button>
            <button
              onClick={handleSyncAllToSupabase}
              disabled={supabaseSyncing}
              className="flex items-center space-x-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-extrabold text-xs shadow-md shadow-indigo-500/20 transition cursor-pointer disabled:opacity-50"
            >
              <HardDrive className={`w-3.5 h-3.5 ${supabaseSyncing ? 'animate-spin' : ''}`} />
              <span>{supabaseSyncing ? 'Pushing Data...' : 'Push All Local Data to Cloud'}</span>
            </button>
            <a
              href="https://supabase.com/dashboard/project/nywznyvvqhiiktvoskkv/sql"
              target="_blank"
              rel="noreferrer"
              className="flex items-center space-x-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition border border-slate-200"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>SQL Editor</span>
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200">
            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-1">Connected Project URL</span>
            <p className="font-mono font-bold text-slate-800 text-[11px] truncate">
              https://nywznyvvqhiiktvoskkv.supabase.co
            </p>
          </div>

          <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200">
            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-1">Storage Bucket</span>
            <p className="font-mono font-bold text-emerald-700 text-[11px]">
              audit-photos (Public S3-Compatible Direct Upload)
            </p>
          </div>
        </div>

        {supabaseTest && !supabaseTest.testing && (
          <div className={`p-4 rounded-2xl text-xs font-bold flex items-start space-x-2.5 animate-fade-in ${
            supabaseTest.message ? 'bg-emerald-50 text-emerald-900 border border-emerald-300' : 'bg-rose-50 text-rose-900 border border-rose-300'
          }`}>
            {supabaseTest.message ? <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" /> : <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />}
            <div className="space-y-1">
              <div>{supabaseTest.message || `Cloud Error: ${supabaseTest.error}`}</div>
              {supabaseTest.error && (
                <p className="text-[11px] font-normal text-rose-700">
                  Tip: If your Supabase free project was paused due to inactivity, log in to{' '}
                  <a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer" className="underline font-bold text-indigo-600 hover:text-indigo-800">
                    supabase.com/dashboard
                  </a>{' '}
                  and click <strong>&quot;Restore Project&quot;</strong>. Then click &quot;Push All Local Data to Cloud&quot; above.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* 4. DATABASE & IMAGE STORAGE QUOTA STATUS (ADMIN ONLY)              */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      {isStrictAdmin && (
        <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xl shadow-slate-300/40 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 flex items-center space-x-2">
                <HardDrive className="w-5 h-5 text-indigo-600" />
                <span>DATABASE &amp; IMAGE STORAGE STATUS</span>
                <span className="text-[10px] font-black bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded-md">
                  Admin Only
                </span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 font-semibold">
                Live capacity monitor for Supabase PostgreSQL database (500 MB plan limit) and Image Storage bucket (`audit-photos`, 1,024 MB limit).
              </p>
            </div>

            <button
              type="button"
              onClick={handleFetchDbStatus}
              disabled={loadingDbStatus}
              className="flex items-center space-x-1.5 px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-2xl font-extrabold text-xs transition border border-indigo-200 self-start sm:self-auto cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingDbStatus ? 'animate-spin' : ''}`} />
              <span>{loadingDbStatus ? 'Calculating...' : 'Refresh Storage Usage'}</span>
            </button>
          </div>

          {loadingDbStatus && !dbStatus ? (
            <div className="py-8 text-center text-xs font-bold text-slate-500 flex items-center justify-center space-x-2">
              <RefreshCw className="w-4 h-4 animate-spin text-indigo-600" />
              <span>Scanning Supabase tables and `audit-photos` image storage...</span>
            </div>
          ) : dbStatus?.success && dbStatus.database && dbStatus.storage ? (
            (() => {
              const db = dbStatus.database;
              const st = dbStatus.storage;
              const formatBytes = (b: number) => {
                if (b < 1024) return `${b} B`;
                if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
                return `${(b / (1024 * 1024)).toFixed(2)} MB`;
              };
              const barColor = (pct: number) =>
                pct >= 85 ? 'bg-rose-600' : pct >= 65 ? 'bg-amber-500' : 'bg-emerald-500';

              return (
                <div className="space-y-5">
                  {/* Top Summary Quota Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* PostgreSQL Database Usage */}
                    <div className="bg-slate-50/90 p-5 rounded-2xl border border-slate-200 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <div className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
                            <Database className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-xs font-extrabold text-slate-900">PostgreSQL Database</div>
                            <div className="text-[10px] font-semibold text-slate-500">
                              {db.totalRows.toLocaleString()} total rows across {db.tables.length} tables
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-xs font-black px-2.5 py-1 rounded-xl border ${
                            db.percentUsed >= 85
                              ? 'bg-rose-100 text-rose-800 border-rose-200'
                              : db.percentUsed >= 65
                              ? 'bg-amber-100 text-amber-800 border-amber-200'
                              : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                          }`}
                        >
                          {db.percentUsed}% Used
                        </span>
                      </div>

                      <div className="w-full h-3 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${barColor(db.percentUsed)}`}
                          style={{ width: `${Math.max(2, Math.min(100, db.percentUsed))}%` }}
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs pt-1">
                        <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                          <span className="text-[10px] text-slate-400 font-bold block">Est. Used</span>
                          <strong className="text-slate-900 font-extrabold">{db.usedMb} MB</strong>
                        </div>
                        <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                          <span className="text-[10px] text-slate-400 font-bold block">Remaining</span>
                          <strong className="text-emerald-700 font-extrabold">{db.remainingMb} MB</strong>
                        </div>
                        <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                          <span className="text-[10px] text-slate-400 font-bold block">Total Quota</span>
                          <strong className="text-indigo-700 font-extrabold">{db.quotaMb} MB</strong>
                        </div>
                      </div>
                    </div>

                    {/* Image Storage Usage */}
                    <div className="bg-slate-50/90 p-5 rounded-2xl border border-slate-200 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                            <ImageIcon className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-xs font-extrabold text-slate-900">Image Storage (`{st.bucket}`)</div>
                            <div className="text-[10px] font-semibold text-slate-500">
                              {st.totalFiles.toLocaleString()} stored images (exact bucket usage)
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-xs font-black px-2.5 py-1 rounded-xl border ${
                            st.percentUsed >= 85
                              ? 'bg-rose-100 text-rose-800 border-rose-200'
                              : st.percentUsed >= 65
                              ? 'bg-amber-100 text-amber-800 border-amber-200'
                              : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                          }`}
                        >
                          {st.percentUsed}% Used
                        </span>
                      </div>

                      <div className="w-full h-3 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${barColor(st.percentUsed)}`}
                          style={{ width: `${Math.max(2, Math.min(100, st.percentUsed))}%` }}
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs pt-1">
                        <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                          <span className="text-[10px] text-slate-400 font-bold block">Images Used</span>
                          <strong className="text-slate-900 font-extrabold">{st.usedMb} MB</strong>
                        </div>
                        <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                          <span className="text-[10px] text-slate-400 font-bold block">Remaining</span>
                          <strong className="text-emerald-700 font-extrabold">{st.remainingMb} MB</strong>
                        </div>
                        <div className="bg-white p-2.5 rounded-xl border border-slate-200/80">
                          <span className="text-[10px] text-slate-400 font-bold block">Total Quota</span>
                          <strong className="text-indigo-700 font-extrabold">{st.quotaMb} MB (1 GB)</strong>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Image Folders + Per-Table Breakdown */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                    {/* Bucket Folder Breakdown */}
                    <div className="border border-slate-200 rounded-2xl overflow-hidden">
                      <div className="bg-slate-100 px-4 py-2.5 font-extrabold text-slate-800 text-[11px] uppercase tracking-wider border-b border-slate-200">
                        Image Storage Breakdown (`{st.bucket}`)
                      </div>
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50 text-[10px] font-bold text-slate-500 uppercase border-b border-slate-100">
                            <th className="px-4 py-2">Folder</th>
                            <th className="px-4 py-2 text-right">Files</th>
                            <th className="px-4 py-2 text-right">Size</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {st.folders.map((f) => (
                            <tr key={f.label} className="hover:bg-slate-50">
                              <td className="px-4 py-2 font-bold text-slate-800">{f.label}</td>
                              <td className="px-4 py-2 text-right font-mono font-bold text-indigo-700">{f.files}</td>
                              <td className="px-4 py-2 text-right font-mono font-bold text-slate-700">{formatBytes(f.bytes)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* PostgreSQL Tables Breakdown */}
                    <div className="border border-slate-200 rounded-2xl overflow-hidden">
                      <div className="bg-slate-100 px-4 py-2.5 font-extrabold text-slate-800 text-[11px] uppercase tracking-wider border-b border-slate-200">
                        Database Table Records &amp; Est. Size
                      </div>
                      <div className="max-h-56 overflow-y-auto">
                        <table className="w-full text-left border-collapse">
                          <thead className="sticky top-0 bg-slate-50">
                            <tr className="text-[10px] font-bold text-slate-500 uppercase border-b border-slate-100">
                              <th className="px-4 py-2">Table</th>
                              <th className="px-4 py-2 text-right">Rows</th>
                              <th className="px-4 py-2 text-right">Est. Size</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {db.tables.map((t) => (
                              <tr key={t.table} className="hover:bg-slate-50">
                                <td className="px-4 py-1.5 font-mono font-bold text-slate-800">{t.table}</td>
                                <td className="px-4 py-1.5 text-right font-mono font-bold text-indigo-700">{t.rows.toLocaleString()}</td>
                                <td className="px-4 py-1.5 text-right font-mono font-semibold text-slate-600">{formatBytes(t.estimatedBytes)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>

                  {dbStatus.checkedAt && (
                    <p className="text-[10px] text-slate-400 font-semibold text-right">
                      Last checked: {new Date(dbStatus.checkedAt).toLocaleString()} • Database size includes ~10 MB PostgreSQL system overhead estimate; Image storage reflects exact Supabase Storage file sizes.
                    </p>
                  )}
                </div>
              );
            })()
          ) : (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs font-bold text-rose-700">
              {dbStatus?.message || 'Unable to load database & image storage statistics.'}
            </div>
          )}
        </div>
      )}

      {/* FPR Add / Edit Modal */}
      {showFprForm && typeof window !== 'undefined' && createPortal(
        <FprModal
          entry={editingFpr}
          sections={SECTIONS}
          departments={DEPARTMENTS}
          lines={StorageEngine.getLines()}
          onClose={() => { setShowFprForm(false); setEditingFpr(null); }}
          onSave={handleSaveFprEntry}
        />,
        document.body
      )}

      {/* User Add / Edit Modal */}
      {isUserModalOpen && (
        <UserModal
          user={editingUser}
          onClose={() => {
            setIsUserModalOpen(false);
            setEditingUser(null);
          }}
          onSave={handleSaveUser}
        />
      )}
    </div>
  );
};
