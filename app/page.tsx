'use client';

import React, { useState, useEffect } from 'react';
import { Navbar } from '../components/Navbar';
import { Sidebar } from '../components/Sidebar';
import { DashboardView } from '../components/DashboardView';
import { NewAuditForm } from '../components/NewAuditForm';
import { ActionTrackingView } from '../components/ActionTrackingView';
import { AuditHistoryView } from '../components/AuditHistoryView';
import { DraftsView } from '../components/DraftsView';
import { SettingsView } from '../components/SettingsView';
import { AboutView } from '../components/AboutView';
import { AuditPointSetupView } from '../components/AuditPointSetupView';
import { PlantStructurePanel } from '../components/PlantStructurePanel';
import { LoginPage } from '../components/LoginPage';
import { StorageEngine } from '../lib/storageEngine';
import { SupabaseBackendClient } from '../lib/supabaseBackend';
import { AuthUser } from '../lib/types';
import {
  LayoutDashboard,
  ClipboardPlus,
  AlertOctagon,
  History,
  Settings,
  CheckSquare,
  Save,
  FileSpreadsheet,
  Info,
} from 'lucide-react';


export default function Home() {
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [openActionCount, setOpenActionCount] = useState<number>(0);
  const [activeDraft, setActiveDraft] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authInitialized, setAuthInitialized] = useState<boolean>(false);
  const [urlAuditId, setUrlAuditId] = useState<string | undefined>(undefined);
  const [urlActionId, setUrlActionId] = useState<string | undefined>(undefined);
  const [deepLinkTab, setDeepLinkTab] = useState<string | null>(null);

  useEffect(() => {
    StorageEngine.initializeDemoData();
    const storedUser = StorageEngine.getCurrentUser();
    // Only set currentUser if an explicit login session exists
    setCurrentUser(storedUser || null);
    setAuthInitialized(true);

    // Initial background sync from Supabase so incognito & new devices load full data
    SupabaseBackendClient.syncAllFromCloud().then(() => {
      const actions = StorageEngine.getActions();
      const openCount = actions.filter((a) => a.status === 'Open' || a.status === 'In Progress' || a.status === 'Pending Verification').length;
      setOpenActionCount(openCount);
    }).catch(() => {});

    const actions = StorageEngine.getActions();
    const openCount = actions.filter((a) => a.status === 'Open' || a.status === 'In Progress' || a.status === 'Pending Verification').length;
    setOpenActionCount(openCount);

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      const auditIdParam = params.get('auditId');
      const actionIdParam = params.get('actionId');
      if (auditIdParam) setUrlAuditId(auditIdParam);
      if (actionIdParam) setUrlActionId(actionIdParam);

      const resolvedTab =
        tabParam &&
        ['dashboard', 'new-audit', 'drafts', 'actions', 'audits', 'history', 'master', 'audit-point-setup', 'checkpoint-setup', 'plant-structure', 'digest-settings', 'settings'].includes(tabParam)
          ? tabParam
          : auditIdParam || actionIdParam
          ? 'actions'
          : null;
      if (resolvedTab) {
        setDeepLinkTab(resolvedTab);
        setActiveTab(resolvedTab);
      }
    }
  }, []);

  useEffect(() => {
    const actions = StorageEngine.getActions();
    const openCount = actions.filter((a) => a.status === 'Open' || a.status === 'In Progress' || a.status === 'Pending Verification').length;
    setOpenActionCount(openCount);
  }, [activeTab]);

  const handleLogout = () => {
    StorageEngine.logout();
    setCurrentUser(null);
  };

  const handleResumeDraft = (draft: any) => {
    setActiveDraft(draft);
    setActiveTab('new-audit');
  };

  if (!authInitialized) {
    return <div className="h-screen bg-slate-900 flex items-center justify-center text-white text-xs font-bold">Loading Borosil Portal...</div>;
  }

  if (!currentUser) {
    return (
      <LoginPage
        onLoginSuccess={(user) => {
          setCurrentUser(user);
          setActiveTab(deepLinkTab || (urlAuditId || urlActionId ? 'actions' : 'dashboard'));
        }}
      />
    );
  }

  const isAuditorOrAdmin = currentUser.role === 'Admin' || currentUser.role === 'QA' || currentUser.role === 'Auditor';

  return (
    <div className="h-screen max-h-screen overflow-hidden bg-slate-200/60 flex flex-col font-sans text-slate-800">
      {/* Fixed Top Navbar */}
      <Navbar
        currentTab={activeTab}
        onTabChange={setActiveTab}
        currentUser={currentUser}
        onLogout={handleLogout}
        onRoleChange={(newRole) => {
          if (currentUser) setCurrentUser({ ...currentUser, role: newRole });
        }}
      />

      <div className="flex-1 flex overflow-hidden">
        {/* Fixed Desktop Navigation Sidebar */}
        <Sidebar
          activeTab={activeTab}
          onTabChange={setActiveTab}
          openActionCount={openActionCount}
          isAdmin={currentUser.role === 'Admin'}
          userRole={currentUser.role}
        />

        {/* Scrollable Main Content Area */}
        <main className="flex-1 p-4 md:p-6 overflow-y-auto max-w-7xl mx-auto w-full">
          {activeTab === 'dashboard' && <DashboardView onNavigate={setActiveTab} currentUser={currentUser} />}
          {activeTab === 'new-audit' && (
            isAuditorOrAdmin ? (
              <NewAuditForm
                key={activeDraft?.header?.auditId || 'new-audit-form'}
                initialDraft={activeDraft}
                currentUser={currentUser}
                onNavigate={setActiveTab}
                onSuccess={(auditId) => {
                  setActiveDraft(null);
                  setActiveTab('audits');
                }}
                onCancel={() => {
                  setActiveDraft(null);
                  setActiveTab('dashboard');
                }}
              />
            ) : <DashboardView onNavigate={setActiveTab} currentUser={currentUser} />
          )}
          {activeTab === 'drafts' && (
            isAuditorOrAdmin ? <DraftsView onResumeDraft={handleResumeDraft} /> : <DashboardView onNavigate={setActiveTab} currentUser={currentUser} />
          )}
          {activeTab === 'actions' && (
            <ActionTrackingView
              onNavigate={setActiveTab}
              currentUser={currentUser}
              initialAuditId={urlAuditId}
              initialActionId={urlActionId}
              onClearDeepLink={() => {
                setUrlAuditId(undefined);
                setUrlActionId(undefined);
                setDeepLinkTab(null);
                if (typeof window !== 'undefined') {
                  window.history.replaceState({}, '', '/?tab=actions');
                }
              }}
            />
          )}
          {activeTab === 'audits' && <AuditHistoryView />}
          {activeTab === 'audit-point-setup' && (
            currentUser.role === 'Admin' ? <AuditPointSetupView isAdmin={true} /> : <DashboardView onNavigate={setActiveTab} currentUser={currentUser} />
          )}
          {activeTab === 'plant-structure' && (
            currentUser.role === 'Admin' ? (
              <div className="space-y-4">
                <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xl shadow-slate-300/40">
                  <h2 className="text-lg font-extrabold text-slate-900 mb-1">Plant Structure Settings</h2>
                  <p className="text-xs text-slate-500 font-semibold">Manage your plant hierarchy — Sections, Sub-Sections, and Lines / Machines.</p>
                </div>
                <PlantStructurePanel />
              </div>
            ) : <DashboardView onNavigate={setActiveTab} currentUser={currentUser} />
          )}
          {activeTab === 'settings' && (
            currentUser.role === 'Admin' ? <SettingsView currentUser={currentUser} /> : <DashboardView onNavigate={setActiveTab} currentUser={currentUser} />
          )}
          {activeTab === 'about' && <AboutView />}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 flex items-center justify-around py-2 px-1 text-slate-600 shadow-lg select-none">
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`flex flex-col items-center justify-center py-1 px-2 rounded-lg text-[10px] font-bold transition ${
            activeTab === 'dashboard' ? 'text-indigo-600' : 'hover:text-slate-900'
          }`}
        >
          <LayoutDashboard className="w-5 h-5 mb-0.5" />
          <span>Dashboard</span>
        </button>

        {isAuditorOrAdmin && (
          <button
            onClick={() => setActiveTab('new-audit')}
            className={`flex flex-col items-center justify-center py-1 px-2 rounded-lg text-[10px] font-bold transition ${
              activeTab === 'new-audit' ? 'text-indigo-600' : 'hover:text-slate-900'
            }`}
          >
            <ClipboardPlus className="w-5 h-5 mb-0.5 text-indigo-600" />
            <span>Audit</span>
          </button>
        )}

        {isAuditorOrAdmin && (
          <button
            onClick={() => setActiveTab('drafts')}
            className={`flex flex-col items-center justify-center py-1 px-2 rounded-lg text-[10px] font-bold transition ${
              activeTab === 'drafts' ? 'text-indigo-600' : 'hover:text-slate-900'
            }`}
          >
            <Save className="w-5 h-5 mb-0.5 text-amber-600" />
            <span>Drafts</span>
          </button>
        )}

        <button
          onClick={() => setActiveTab('actions')}
          className={`relative flex flex-col items-center justify-center py-1 px-2 rounded-lg text-[10px] font-bold transition ${
            activeTab === 'actions' ? 'text-indigo-600' : 'hover:text-slate-900'
          }`}
        >
          <AlertOctagon className="w-5 h-5 mb-0.5 text-rose-600" />
          <span>Actions</span>
          {openActionCount > 0 && (
            <span className="absolute top-1 right-2 w-4 h-4 rounded-full bg-rose-600 text-white font-bold text-[9px] flex items-center justify-center">
              {openActionCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('audits')}
          className={`flex flex-col items-center justify-center py-1 px-2 rounded-lg text-[10px] font-bold transition ${
            activeTab === 'audits' ? 'text-indigo-600' : 'hover:text-slate-900'
          }`}
        >
          <History className="w-5 h-5 mb-0.5 text-blue-600" />
          <span>History</span>
        </button>

        {currentUser.role === 'Admin' && (
          <button
            onClick={() => setActiveTab('settings')}
            className={`flex flex-col items-center justify-center py-1 px-2 rounded-lg text-[10px] font-bold transition ${
              activeTab === 'settings' ? 'text-indigo-600' : 'hover:text-slate-900'
            }`}
          >
            <Settings className="w-5 h-5 mb-0.5 text-slate-700" />
            <span>Settings</span>
          </button>
        )}

        <button
          onClick={() => setActiveTab('about')}
          className={`flex flex-col items-center justify-center py-1 px-2 rounded-lg text-[10px] font-bold transition ${
            activeTab === 'about' ? 'text-indigo-600' : 'hover:text-slate-900'
          }`}
        >
          <Info className="w-5 h-5 mb-0.5 text-indigo-600" />
          <span>About</span>
        </button>
      </nav>
    </div>
  );
}
