import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTags } from '../contexts/TagsContext';
import { useEnvironment } from '../contexts/EnvironmentContext';
import { useAuth } from '../contexts/AuthContext';
import { useMediaQuery } from '../hooks/useMediaQuery';
import MobileBottomSheet from '../components/Shared/MobileBottomSheet';
import type { Tag } from '../data/tags';
import { deleteMyAccount } from '../api/userService';
import {
  inviteToWorkspace,
  listWorkspaceInvitations,
  revokeWorkspaceInvitation,
  getMyInvitations,
  acceptInvitation,
  declineInvitation,
  type WorkspaceInvitation,
  type PendingInvitation,
} from '../api/invitationService';

export default function Settings() {
  const { tags, updateTag, deleteTag } = useTags();
  const { environments, currentEnvironment, setCurrentEnvironmentId, createEnvironment, updateEnvironment, deleteEnvironment } = useEnvironment();
  const { user, logout } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'Features';
  const activeSubTab = searchParams.get('sub') || 'Tags';
  const isMobile = useMediaQuery('(max-width: 1023px)'); // Matches the rule for tablet/mobile range

  const handleTabChange = (tab: string) => {
    setSearchParams({ tab });
  };

  const handleSubTabChange = (sub: string) => {
    setSearchParams({ tab: activeTab, sub });
  };

  return (
    <div className="flex flex-col md:flex-row w-full h-full bg-[#010810] font-sans overflow-hidden text-white">
      <div className="w-full md:w-64 flex-shrink-0 border-b md:border-b-0 md:border-r border-white/[0.05] flex flex-col pt-4 md:pt-8">
        <nav className="flex flex-row md:flex-col gap-2 md:gap-1 px-3 overflow-x-auto no-scrollbar pb-4 md:pb-0 md:overflow-y-auto">
          <SidebarItem label="Account" icon="person" active={activeTab === 'Account'} onClick={() => handleTabChange('Account')} />
          <SidebarItem label="Workspaces" icon="workspaces" active={activeTab === 'Workspaces'} onClick={() => handleTabChange('Workspaces')} />
          <SidebarItem label="Features" icon="extension" active={activeTab === 'Features'} onClick={() => handleTabChange('Features')} />
          <SidebarItem label="Data" icon="database" active={activeTab === 'Data'} onClick={() => handleTabChange('Data')} />
          <SidebarItem label="Subscription" icon="card_membership" active={activeTab === 'Subscription'} onClick={() => handleTabChange('Subscription')} />
        </nav>
      </div>
      <div className="flex-1 flex flex-col overflow-hidden min-h-0">
        {activeTab === 'Features' && (
          <div className="h-14 flex-shrink-0 border-b border-white/[0.05] flex items-center px-4 md:px-8 gap-6 md:gap-8 overflow-x-auto no-scrollbar">
            <SubNavButton label="Tags" active={activeSubTab === 'Tags'} onClick={() => handleSubTabChange('Tags')} />
            <SubNavButton label="Goals" active={activeSubTab === 'Goals'} onClick={() => handleSubTabChange('Goals')} />
            <SubNavButton label="Recurring" active={activeSubTab === 'Recurring'} onClick={() => handleSubTabChange('Recurring')} />
          </div>
        )}
        <div className="flex-1 overflow-y-auto p-4 md:p-8 no-scrollbar">
          {activeTab === 'Account' && (
            <AccountPanel user={user} environments={environments} onLogout={logout} />
          )}
          {activeTab === 'Workspaces' && (
            <WorkspacesPanel
              environments={environments}
              currentEnvironmentId={currentEnvironment?.id ?? null}
              onSwitch={setCurrentEnvironmentId}
              onCreate={createEnvironment}
              onUpdate={updateEnvironment}
              onDelete={deleteEnvironment}
              isMobile={isMobile}
            />
          )}
          {activeTab === 'Features' && activeSubTab === 'Tags' && (
            <div className="max-w-3xl animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="mb-8">
                <h2 className="text-[24px] font-black text-white tracking-tight mb-2 font-public-sans">Tags</h2>
                <p className="text-[14px] text-[#486e9e] font-medium leading-relaxed font-public-sans">
                  Manage your custom labels to categorize and track transactions beyond category buckets.
                  Updates here apply globally to all existing associations.
                </p>
              </div>
              <div className="grid gap-4">
                {tags.map(tag => (
                  <TagEntry key={tag.id} tag={tag} onUpdate={(u) => updateTag(tag.id, u)} onDelete={() => deleteTag(tag.id)} />
                ))}
              </div>
              <button className="mt-8 flex items-center gap-2 px-4 h-10 rounded-xl bg-[#5b96f1]/10 border border-[#5b96f1]/20 text-[13px] font-bold text-[#5b96f1] hover:bg-[#5b96f1]/20 transition-all">
                <span className="material-symbols-outlined text-[18px]">add</span>
                Create New Tag
              </button>
            </div>
          )}
          {activeTab === 'Data' && (
            <DataPanel />
          )}
          {activeTab === 'Subscription' && (
            <SubscriptionPanel />
          )}
        </div>
      </div>
    </div>
  );
}

function DataPanel() {
  return (
    <div className="max-w-3xl animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="hidden md:block mb-8">
        <h2 className="text-[24px] font-black text-white tracking-tight mb-2 font-public-sans">Data Management</h2>
        <p className="text-[14px] text-[#486e9e] font-medium leading-relaxed font-public-sans">
          Export your data, manage backups, or clear your transaction history.
        </p>
      </div>
      <div className="grid gap-4">
        <div className="p-6 rounded-[24px] bg-white/[0.02] border border-white/5 flex items-center justify-between group hover:bg-white/[0.04] transition-all">
          <div className="flex items-center gap-5">
            <div className="w-14 h-14 rounded-2xl bg-[#5b96f1]/10 flex items-center justify-center text-[#5b96f1] shadow-inner">
              <span className="material-symbols-outlined text-[28px]">download</span>
            </div>
            <div>
              <div className="text-[17px] font-bold text-white font-public-sans tracking-tight">Export Data</div>
              <div className="text-[13px] text-[#486e9e] font-medium mt-0.5">Download all your data in JSON or CSV format.</div>
            </div>
          </div>
          <button className="h-11 px-5 rounded-xl bg-white/5 border border-white/10 text-[12px] font-black uppercase tracking-widest text-white hover:bg-[#5b96f1] hover:border-[#5b96f1] transition-all active:scale-95">Export</button>
        </div>

        <div className="p-6 rounded-[24px] bg-white/[0.02] border border-white/5 flex items-center justify-between opacity-60">
          <div className="flex items-center gap-5">
            <div className="w-14 h-14 rounded-2xl bg-[#a78bfa]/10 flex items-center justify-center text-[#a78bfa]">
              <span className="material-symbols-outlined text-[28px]">cloud_sync</span>
            </div>
            <div>
              <div className="text-[17px] font-bold text-white font-public-sans tracking-tight">Cloud Backup</div>
              <div className="text-[13px] text-[#486e9e] font-medium mt-0.5">Enable automatic encrypted cloud backups.</div>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-[#a78bfa]/10 text-[#a78bfa] text-[10px] font-black uppercase tracking-[1px] border border-[#a78bfa]/20">Coming Soon</span>
        </div>
      </div>
    </div>
  );
}

function SubscriptionPanel() {
  return (
    <div className="max-w-3xl animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="hidden md:block mb-8">
        <h2 className="text-[24px] font-black text-white tracking-tight mb-2 font-public-sans">Subscription</h2>
        <p className="text-[14px] text-[#486e9e] font-medium leading-relaxed font-public-sans">
          Manage your plan and billing details.
        </p>
      </div>

      <div className="p-8 rounded-[40px] bg-gradient-to-br from-[#1a2235] to-[#010810] border border-white/10 relative overflow-hidden group shadow-2xl">
        <div className="absolute top-0 right-0 p-12 opacity-[0.03] group-hover:opacity-[0.05] transition-opacity">
          <span className="material-symbols-outlined text-[180px] rotate-12">stars</span>
        </div>

        <div className="relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#5b96f1]/10 border border-[#5b96f1]/20 mb-6">
            <span className="w-2 h-2 rounded-full bg-[#5b96f1] animate-pulse shadow-[0_0_8px_#5b96f1]" />
            <span className="text-[10px] font-black uppercase tracking-[1.5px] text-[#5b96f1]">Current Plan</span>
          </div>

          <h3 className="text-[40px] font-black text-white tracking-tighter mb-3 font-public-sans leading-none">Free Explorer</h3>
          <p className="text-[17px] text-[#8a94a6] font-medium mb-10 max-w-md leading-relaxed">
            You're currently on the free plan. Upgrade to <span className="text-white font-bold">Pro</span> for unlimited shared workspaces and advanced AI insights.
          </p>

          <div className="flex flex-col sm:flex-row items-center gap-4">
            <button className="w-full sm:w-auto h-14 px-10 rounded-[20px] bg-[#5b96f1] text-white text-[14px] font-black uppercase tracking-[1px] hover:bg-[#4a85e0] hover:-translate-y-0.5 transition-all shadow-xl shadow-[#5b96f1]/20">
              Upgrade to Pro
            </button>
            <button className="w-full sm:w-auto h-14 px-8 rounded-[20px] bg-white/5 border border-white/10 text-[13px] font-bold text-white/60 hover:text-white hover:bg-white/10 transition-all">
              Manage Billing
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SidebarItem({ label, icon, active, onClick }: { label: string; icon: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`w-auto md:w-full flex-shrink-0 flex items-center gap-2 md:gap-3 px-3 py-2 md:py-0 md:h-11 rounded-xl transition-all ${active ? 'bg-white/5 text-white' : 'text-[#486e9e] hover:bg-white/[0.02] hover:text-[#8a94a6]'}`}
    >
      <span className="material-symbols-outlined text-[18px] md:text-[20px]">{icon}</span>
      <span className="text-[13px] md:text-[14px] font-extrabold whitespace-nowrap">{label}</span>
    </button>
  );
}

function SubNavButton({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`h-full flex-shrink-0 border-b-2 transition-all text-[12px] md:text-[13px] font-extrabold uppercase tracking-widest whitespace-nowrap ${active ? 'border-[#5b96f1] text-white' : 'border-transparent text-[#486e9e] hover:text-[#8a94a6]'}`}
    >
      {label}
    </button>
  );
}

function TagEntry({ tag, onUpdate, onDelete }: { tag: Tag; onUpdate: (u: Partial<Tag>) => void | Promise<void>; onDelete: () => void | Promise<void> }) {
  const [isEditing, setIsEditing] = useState(false);
  const [tempLabel, setTempLabel] = useState(tag.label);
  return (
    <div className="group flex items-center justify-between p-4 rounded-2xl bg-white/[0.02] border border-white/5 hover:bg-white/[0.04] transition-all">
      <div className="flex items-center gap-4">
        <div className={`w-3 h-3 rounded-full ${tag.dotColor} shadow-[0_0_12px_rgba(255,255,255,0.1)]`} />
        {isEditing ? (
          <input
            autoFocus
            className="bg-transparent border-none outline-none text-[15px] font-extrabold text-white w-48"
            value={tempLabel}
            onChange={(e) => setTempLabel(e.target.value)}
            onBlur={() => { void onUpdate({ label: tempLabel }); setIsEditing(false); }}
            onKeyDown={(e) => { if (e.key === 'Enter') { void onUpdate({ label: tempLabel }); setIsEditing(false); } }}
          />
        ) : (
          <span className="text-[15px] font-extrabold text-white tracking-tight">{tag.label}</span>
        )}
      </div>
      <div className="flex items-center gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
        <button onClick={() => setIsEditing(true)} className="w-8 h-8 rounded-lg hover:bg-white/5 flex items-center justify-center text-[#486e9e] hover:text-white transition-all">
          <span className="material-symbols-outlined text-[18px]">edit</span>
        </button>
        <button onClick={() => { void onDelete(); }} className="w-8 h-8 rounded-lg hover:bg-[#ef4444]/10 flex items-center justify-center text-[#486e9e] hover:text-[#ef4444] transition-all">
          <span className="material-symbols-outlined text-[18px]">delete</span>
        </button>
      </div>
    </div>
  );
}

function WorkspacesPanel({
  environments,
  currentEnvironmentId,
  onSwitch,
  onCreate,
  onUpdate,
  onDelete,
  isMobile,
}: {
  environments: any[];
  currentEnvironmentId: string | null;
  onSwitch: (id: string) => void;
  onCreate: any;
  onUpdate: any;
  onDelete: any;
  isMobile: boolean;
}) {
  const [showForm, setShowForm] = useState(false);
  const [editingWorkspace, setEditingWorkspace] = useState<any | null>(null);
  const [invitingWorkspace, setInvitingWorkspace] = useState<any | null>(null);
  const [myInvites, setMyInvites] = useState<PendingInvitation[]>([]);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<'PERSONAL' | 'SHARED'>('SHARED');
  const [busy, setBusy] = useState(false);

  const PALETTE = [
    { main: '#8b5cf6' }, // 0: Purple
    { main: '#10b981' }, // 1: Green
    { main: '#eab308' }, // 2: Yellow
    { main: '#f97316' }, // 3: Orange
    { main: '#3b82f6' }, // 4: Blue
    { main: '#ec4899' }, // 5: Pink
    { main: '#ef4444' }, // 6: Red
    { main: '#06b6d4' }, // 7: Cyan
    { main: '#6366f1' }, // 8: Indigo
    { main: '#f43f5e' }  // 9: Rose
  ];

  const getWorkspaceTheme = (index: number) => {
    const color = PALETTE[index % PALETTE.length];
    const hex = color.main;
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    
    return {
      main: hex,
      border: `rgba(${r}, ${g}, ${b}, 0.4)`,
      bg: `rgba(${r}, ${g}, ${b}, 0.1)`,
      shadow: `rgba(${r}, ${g}, ${b}, 0.25)`,
      pillShadow: `rgba(${r}, ${g}, ${b}, 0.4)`
    };
  };

  useEffect(() => {
    getMyInvitations()
      .then(setMyInvites)
      .catch(() => setMyInvites([]));
  }, []);

  const handleAdd = async () => {
    if (!newName.trim()) return;
    setBusy(true);
    try {
      await onCreate(newName.trim(), newType);
      setNewName('');
      setShowForm(false);
    } finally {
      setBusy(false);
    }
  };

  const handleUpdate = async (ws: any, name: string) => {
    setBusy(true);
    try {
      await onUpdate(ws.id, { name });
      setEditingWorkspace(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-3xl animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Page Title - Mobile only */}
      <div className="md:hidden mb-6 px-1">
        <h2 className="text-[28px] font-black text-white tracking-[-0.03em] font-public-sans leading-tight">Workspaces</h2>
        <p className="text-[11px] font-bold uppercase tracking-[1px] text-[#486e9e] mt-1">Manage your environments</p>
      </div>

      {myInvites.length > 0 && (
        <div className="grid gap-3 mb-4">
          {myInvites.map((invite) => (
            <MyInviteRow
              key={invite.token}
              invite={invite}
              onAccepted={() => setMyInvites((prev) => prev.filter((item) => item.token !== invite.token))}
              onDeclined={() => setMyInvites((prev) => prev.filter((item) => item.token !== invite.token))}
            />
          ))}
        </div>
      )}

      <div className="grid gap-3 md:gap-4">
        {environments.map((ws, idx) => {
          const isActive = ws.id === currentEnvironmentId;
          const isEditing = editingWorkspace?.id === ws.id;
          const isInviting = invitingWorkspace?.id === ws.id;
          const colors = getWorkspaceTheme(idx);

          return (
            <div
              key={ws.id}
              onClick={() => { if (!isActive) onSwitch(ws.id); }}
              className={`group relative overflow-hidden rounded-[24px] border transition-all duration-300 ${isActive
                ? 'bg-white/[0.04] cursor-default'
                : 'bg-white/[0.02] hover:bg-white/[0.04] hover:border-white/10 cursor-pointer'
                }`}
              style={{
                borderColor: isActive ? colors.border : colors.border.replace('0.4', '0.1'),
                boxShadow: isActive ? `0 12px 32px ${colors.shadow}` : undefined
              }}
            >
              <div className="relative z-10 p-4">
                <div className="flex items-center gap-3">
                  {/* Avatar Container */}
                  <div className="shrink-0">
                    <div
                      className="w-14 h-14 rounded-[20px] flex items-center justify-center shrink-0 transition-all group-hover:scale-105 duration-300 text-white"
                      style={{
                        backgroundColor: colors.main,
                        boxShadow: isActive ? `0 8px 24px ${colors.shadow}` : undefined,
                        opacity: isActive ? 1 : 0.7
                      }}
                    >
                      <span className="material-symbols-outlined text-[28px]">
                        {ws.type === 'PERSONAL' ? 'person' : 'group'}
                      </span>
                    </div>
                  </div>

                  {/* Info Block */}
                  <div className="flex-1 min-w-0">
                    <h3 className="text-[16px] font-black text-white truncate tracking-tight font-public-sans leading-tight mb-1">
                      {ws.name}
                    </h3>
                    <div className="flex items-center gap-2 overflow-hidden opacity-60">
                      <span className="text-[9px] font-black uppercase tracking-[1px] font-public-sans shrink-0">
                        {ws.type}
                      </span>
                      <span className="w-0.5 h-0.5 rounded-full bg-white/20 shrink-0" />
                      <span className="text-[9px] font-bold uppercase tracking-[1px] font-public-sans truncate">
                        {ws.role}
                      </span>
                    </div>
                  </div>

                  {/* Status & Actions */}
                  <div className="flex items-center gap-2 shrink-0 ml-auto">
                    {/* Active Status Pill */}
                    {isActive && (
                      <div
                        className="flex items-center gap-2 pl-1 pr-3 py-1 rounded-lg border shrink-0"
                        style={{
                          backgroundColor: colors.bg,
                          borderColor: colors.border
                        }}
                      >
                        <div
                          className="w-6 h-6 rounded-md flex items-center justify-center"
                          style={{
                            backgroundColor: colors.main,
                            boxShadow: `0 2px 8px ${colors.pillShadow}`
                          }}
                        >
                          <span className="material-symbols-outlined text-[16px] text-white font-black">check</span>
                        </div>
                        <span
                          className="text-[11px] font-black uppercase tracking-[1px]"
                          style={{ color: colors.main }}
                        >
                          Active
                        </span>
                      </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => setEditingWorkspace(ws)}
                        className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-[#486e9e] hover:text-white transition-all active:scale-90"
                        title="Edit Workspace"
                      >
                        <span className="material-symbols-outlined text-[20px]">edit</span>
                      </button>

                      <button
                        onClick={() => ws.type === 'SHARED' && setInvitingWorkspace(ws)}
                        className={`w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center transition-all active:scale-90 ${ws.type === 'SHARED' ? 'text-[#486e9e] hover:text-white' : 'text-white/10 cursor-not-allowed'
                          }`}
                        title={ws.type === 'SHARED' ? 'Invite Members' : 'No Invites'}
                      >
                        <span className="material-symbols-outlined text-[20px]">person_add</span>
                      </button>

                      <button
                        onClick={() => (ws.type === 'SHARED' && ws.role === 'ADMIN') ? onDelete(ws.id) : null}
                        className={`w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center transition-all active:scale-90 ${ws.type === 'SHARED' && ws.role === 'ADMIN' ? 'text-[#486e9e] hover:text-[#ef4444]' : 'text-white/10 cursor-not-allowed'
                          }`}
                        title={(ws.type === 'SHARED' && ws.role === 'ADMIN') ? 'Delete Workspace' : 'Locked'}
                      >
                        <span className="material-symbols-outlined text-[20px]">
                          {(ws.type === 'SHARED' && ws.role === 'ADMIN') ? 'delete' : 'lock'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Inline Editing (Desktop Only) */}
                {!isMobile && isEditing && (
                  <div className="mt-5 p-4 rounded-xl bg-white/[0.03] border border-white/5 animate-in slide-in-from-top-2 duration-300">
                    <div className="flex gap-2">
                      <input
                        autoFocus
                        value={newName}
                        onChange={e => setNewName(e.target.value)}
                        placeholder="Workspace Name"
                        className="flex-1 h-11 px-4 rounded-xl bg-white/5 border border-white/10 text-white text-[14px] outline-none focus:border-[#5b96f1]/50 transition-all"
                      />
                      <button
                        onClick={() => handleUpdate(ws, newName)}
                        disabled={busy || !newName.trim()}
                        className="h-11 px-6 rounded-xl bg-[#5b96f1] text-[11px] font-black uppercase tracking-widest text-white disabled:opacity-40 transition-all"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => setEditingWorkspace(null)}
                        className="h-11 px-4 rounded-xl bg-white/5 border border-white/10 text-[11px] font-black uppercase tracking-widest text-white/60 hover:text-white transition-all"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {environments.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 px-6 text-center bg-white/[0.01] border border-dashed border-white/10 rounded-[40px] animate-in fade-in duration-700">
            <div className="w-24 h-24 rounded-full bg-white/5 flex items-center justify-center text-[#486e9e] mb-8">
              <span className="material-symbols-outlined text-[48px]">workspaces</span>
            </div>
            <h4 className="text-[20px] font-black text-white mb-3 font-public-sans uppercase tracking-[2px]">No Workspaces</h4>
            <p className="text-[15px] text-[#486e9e] max-w-[320px] leading-relaxed font-public-sans">
              Create a workspace to start managing your finances with shared access.
            </p>
          </div>
        )}
      </div>

      <div className="mt-8">
        {!showForm ? (
          <button
            onClick={() => { setNewType('SHARED'); setShowForm(true); }}
            className="flex w-fit items-center justify-center gap-3 px-10 h-11 rounded-[20px] bg-[#5b96f1] text-[13px] font-black uppercase tracking-[1.5px] text-white hover:bg-[#4a85e0] transition-all active:scale-[0.98] shadow-lg shadow-[#5b96f1]/20"
          >
            <span className="material-symbols-outlined text-[20px]">add</span>
            Add Workspace
          </button>
        ) : (
          !isMobile && (
            <div className="p-6 rounded-[24px] bg-white/[0.02] border border-white/5 animate-in slide-in-from-bottom-4 duration-500">
              <h4 className="text-[13px] font-black uppercase tracking-[2px] text-white mb-5">Create New Workspace</h4>
              <div className="flex flex-col gap-5">
                <input
                  autoFocus
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  placeholder="Business, Family, Team..."
                  className="h-14 px-5 rounded-xl bg-white/5 border border-white/10 text-white text-[15px] font-bold outline-none focus:border-[#5b96f1]/50 transition-all placeholder:text-white/10"
                />
                <div className="flex gap-3">
                  <button
                    onClick={handleAdd}
                    disabled={busy || !newName.trim()}
                    className="flex-1 h-14 rounded-xl bg-[#5b96f1] text-[13px] font-black uppercase tracking-widest text-white disabled:opacity-40 transition-all shadow-xl shadow-[#5b96f1]/20"
                  >
                    Create Workspace
                  </button>
                  <button
                    onClick={() => setShowForm(false)}
                    className="px-8 h-14 rounded-xl bg-white/5 border border-white/10 text-[13px] font-black uppercase tracking-widest text-white/60 hover:text-white transition-all"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )
        )}
      </div>

      {/* Mobile Invitation Sheet */}
      {isMobile && (
        <MobileBottomSheet
          isOpen={!!invitingWorkspace}
          onClose={() => setInvitingWorkspace(null)}
          title="Invite Members"
        >
          {invitingWorkspace && (
            <InvitePanel environmentId={invitingWorkspace.id} onClose={() => setInvitingWorkspace(null)} />
          )}
        </MobileBottomSheet>
      )}

      {/* Desktop Invitation Modal */}
      {!isMobile && !!invitingWorkspace && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 animate-in fade-in duration-300">
          <div 
            className="absolute inset-0 bg-dark-neutral-overlay" 
            onClick={() => setInvitingWorkspace(null)}
          />
          <div className="relative w-full max-w-lg bg-dark-neutral-surface border border-dark-neutral-border rounded-[32px] p-8 shadow-2xl animate-in zoom-in-95 duration-300">
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-[18px] font-black uppercase tracking-widest text-white">Invite Members</h3>
              <button 
                onClick={() => setInvitingWorkspace(null)}
                className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-white/40 hover:text-white transition-all"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <InvitePanel environmentId={invitingWorkspace.id} onClose={() => setInvitingWorkspace(null)} />
          </div>
        </div>
      )}

      {isMobile && (
        <>
          <MobileBottomSheet
            isOpen={showForm}
            onClose={() => setShowForm(false)}
            title="New Workspace"
          >
            <div className="space-y-6">
              <div className="space-y-2">
                <label className="text-[11px] font-black uppercase tracking-widest text-[#486e9e] ml-1">Workspace Name</label>
                <input
                  autoFocus
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  placeholder="Business, Family, Team..."
                  className="w-full h-14 px-4 rounded-xl bg-white/5 border border-white/10 text-white text-[16px] font-bold outline-none focus:border-[#5b96f1]/50 transition-all"
                />
              </div>
              <button
                onClick={handleAdd}
                disabled={busy || !newName.trim()}
                className="w-full h-14 rounded-xl bg-[#5b96f1] text-[14px] font-black uppercase tracking-widest text-white disabled:opacity-40 transition-all shadow-lg shadow-[#5b96f1]/20"
              >
                Create Workspace
              </button>
            </div>
          </MobileBottomSheet>

          <MobileBottomSheet
            isOpen={!!editingWorkspace}
            onClose={() => setEditingWorkspace(null)}
            title="Edit Workspace"
          >
            <div className="space-y-6">
              <div className="space-y-2">
                <label className="text-[11px] font-black uppercase tracking-widest text-[#486e9e] ml-1">Workspace Name</label>
                <input
                  autoFocus
                  value={newName || editingWorkspace?.name || ''}
                  onChange={e => setNewName(e.target.value)}
                  placeholder="Workspace Name"
                  className="w-full h-14 px-4 rounded-xl bg-white/5 border border-white/10 text-white text-[16px] font-bold outline-none focus:border-[#5b96f1]/50 transition-all"
                />
              </div>
              <button
                onClick={() => handleUpdate(editingWorkspace, newName || editingWorkspace?.name)}
                disabled={busy || !(newName || editingWorkspace?.name)?.trim()}
                className="w-full h-14 rounded-xl bg-[#5b96f1] text-[14px] font-black uppercase tracking-widest text-white disabled:opacity-40 transition-all shadow-lg"
              >
                Save Changes
              </button>
            </div>
          </MobileBottomSheet>
        </>
      )}
    </div>
  );
}

function InvitePanel({ environmentId, onClose }: { environmentId: string; onClose: () => void }) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'WRITE' | 'READ'>('WRITE');
  const [sending, setSending] = useState(false);
  const [invitations, setInvitations] = useState<WorkspaceInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    listWorkspaceInvitations(environmentId)
      .then(setInvitations)
      .catch(() => { })
      .finally(() => setLoading(false));
  }, [environmentId]);

  const handleInvite = async () => {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError('Please enter a valid email address.');
      return;
    }
    setSending(true);
    setError(null);
    setSuccess(null);
    try {
      const created = await inviteToWorkspace(environmentId, trimmed, role);
      setInvitations(prev => [created, ...prev.filter(i => i.id !== created.id)]);
      setEmail('');
      setSuccess(`Invitation sent to ${trimmed}`);
    } catch (e: any) {
      const status = e?.response?.status;
      const raw = e?.response?.data?.message ?? e?.response?.data;
      
      if (status === 404) {
        setError(`User "${trimmed}" was not found. They must sign in to the app at least once before they can be invited.`);
      } else if (status === 409) {
        setError('This user already has a pending invitation or is already a member.');
      } else {
        setError(typeof raw === 'string' ? raw : 'Failed to send invitation. Please try again.');
      }
    } finally {
      setSending(false);
    }
  };

  const handleRevoke = async (inv: WorkspaceInvitation) => {
    try {
      await revokeWorkspaceInvitation(environmentId, inv.id);
      setInvitations(prev => prev.map(i => i.id === inv.id ? { ...i, status: 'REVOKED' as const } : i));
    } catch {
      setError('Failed to revoke invitation.');
    }
  };

  const STATUS_COLOR: Record<string, string> = {
    PENDING: 'text-[#f59e0b]',
    ACCEPTED: 'text-[#10b981]',
    DECLINED: 'text-[#ef4444]',
    REVOKED: 'text-[#486e9e]',
  };

  const pending = invitations.filter(i => i.status === 'PENDING');
  const past = invitations.filter(i => i.status !== 'PENDING');

  return (
    <div className="animate-in fade-in duration-300">
      <div className="flex flex-col gap-6 mb-10">
        <div className="space-y-4">
          <label className="text-[10px] font-black uppercase tracking-[1.5px] text-[#4e617d] px-1">Email Address</label>
          <input
            type="email"
            value={email}
            onChange={e => { setEmail(e.target.value); setError(null); setSuccess(null); }}
            onKeyDown={e => { if (e.key === 'Enter') handleInvite(); }}
            placeholder="colleague@email.com"
            className="w-full h-16 px-6 rounded-[24px] bg-white/5 border border-white/10 text-white text-[16px] font-black placeholder-white/10 outline-none focus:border-[#5b96f1]/50 transition-all shadow-inner"
          />
        </div>
        <div className="space-y-4">
          <label className="text-[10px] font-black uppercase tracking-[1.5px] text-[#4e617d] px-1">Access Level</label>
          <select
            value={role}
            onChange={e => setRole(e.target.value as 'WRITE' | 'READ')}
            className="w-full h-16 px-6 rounded-[24px] bg-white/5 border border-white/10 text-white text-[15px] font-black outline-none cursor-pointer appearance-none hover:bg-white/10 transition-all bg-[url('data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%234e617d%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.5-12.8z%22%2F%3E%3C%2Fsvg%3E')] bg-[length:12px_12px] bg-[right_1.5rem_center] bg-no-repeat"
          >
            <option value="WRITE" className="bg-[#091226]">Can Edit (Full Access)</option>
            <option value="READ" className="bg-[#091226]">Read Only (View Access)</option>
          </select>
        </div>
        <button
          onClick={handleInvite}
          disabled={sending || !email.trim()}
          className="w-full h-16 rounded-[24px] bg-[#5b96f1] text-[15px] font-black uppercase tracking-[2px] text-white hover:bg-[#4a85e0] disabled:opacity-40 transition-all shadow-xl shadow-[#5b96f1]/20 active:scale-[0.98]"
        >
          {sending ? 'Sending...' : 'Send Invitation'}
        </button>
      </div>

      {error && <div className="p-4 rounded-xl bg-[#ef4444]/10 border border-[#ef4444]/20 text-[13px] text-[#ef4444] font-bold mb-6 animate-in shake-in-1 duration-300">{error}</div>}
      {success && <div className="p-4 rounded-xl bg-[#10b981]/10 border border-[#10b981]/20 text-[13px] text-[#10b981] font-bold mb-6 animate-in slide-in-from-top-2 duration-300">{success}</div>}

      {loading && (
        <div className="flex flex-col items-center justify-center py-8 gap-3 opacity-40">
          <span className="material-symbols-outlined animate-spin text-[32px]">sync</span>
          <p className="text-[12px] font-black uppercase tracking-widest">Loading invitations...</p>
        </div>
      )}

      {!loading && pending.length === 0 && past.length === 0 && (
        <div className="flex flex-col items-center justify-center py-12 px-6 text-center bg-white/[0.01] border border-dashed border-white/10 rounded-3xl animate-in fade-in duration-500">
          <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center text-[#486e9e] mb-4">
            <span className="material-symbols-outlined text-[32px]">mail</span>
          </div>
          <h4 className="text-[16px] font-bold text-white mb-2 font-public-sans">No invitations yet</h4>
          <p className="text-[13px] text-[#486e9e] max-w-[240px] leading-relaxed font-public-sans">
            Start collaborating by inviting team members or family to this workspace.
          </p>
        </div>
      )}

      {!loading && (pending.length > 0 || past.length > 0) && (
        <div className="space-y-6">
          {pending.length > 0 && (
            <div className="space-y-3">
              <p className="text-[10px] font-black uppercase tracking-[2px] text-[#486e9e] ml-1">Pending ({pending.length})</p>
              {pending.map(inv => (
                <div key={inv.id} className="flex items-center gap-4 p-4 rounded-2xl bg-white/[0.03] border border-white/5 hover:bg-white/[0.05] transition-all group">
                  <div className="w-10 h-10 rounded-full bg-[#f59e0b]/10 flex items-center justify-center text-[#f59e0b]">
                    <span className="material-symbols-outlined text-[20px]">schedule</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[14px] font-bold text-white truncate tracking-tight font-public-sans">{inv.invitedEmail}</p>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#486e9e] font-public-sans">{inv.role === 'WRITE' ? 'Can Edit' : 'Read Only'}</p>
                  </div>
                  <button onClick={() => handleRevoke(inv)} className="w-10 h-10 rounded-xl flex items-center justify-center text-[#486e9e] hover:text-[#ef4444] hover:bg-[#ef4444]/10 transition-all opacity-100 md:opacity-0 md:group-hover:opacity-100">
                    <span className="material-symbols-outlined text-[18px]">close</span>
                  </button>
                </div>
              ))}
            </div>
          )}

          {past.length > 0 && (
            <div className="space-y-3">
              <p className="text-[10px] font-black uppercase tracking-[2px] text-[#486e9e] ml-1">History</p>
              {past.map(inv => (
                <div key={inv.id} className="flex items-center gap-4 p-4 rounded-2xl bg-white/[0.01] border border-white/5 opacity-60">
                  <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-[#486e9e]">
                    <span className="material-symbols-outlined text-[20px]">history</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[14px] font-bold text-white truncate tracking-tight font-public-sans">{inv.invitedEmail}</p>
                    <p className={`text-[10px] font-bold uppercase tracking-widest font-public-sans ${STATUS_COLOR[inv.status] ?? 'text-[#486e9e]'}`}>{inv.status}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MyInviteRow({
  invite,
  onAccepted,
  onDeclined,
}: {
  invite: PendingInvitation;
  onAccepted: () => void;
  onDeclined: () => void;
}) {
  const [busy, setBusy] = useState<'accept' | 'decline' | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const handle = async (action: 'accept' | 'decline') => {
    setBusy(action);
    setErr(null);
    try {
      if (action === 'accept') {
        await acceptInvitation(invite.token);
        onAccepted();
        window.location.reload();
      } else {
        await declineInvitation(invite.token);
        onDeclined();
      }
    } catch (e: any) {
      const raw = e?.response?.data?.message ?? e?.response?.data;
      setErr(typeof raw === 'string' ? raw : `Failed to ${action} invitation.`);
    } finally {
      setBusy(null);
    }
  };

  const typeColor: Record<string, string> = {
    PERSONAL: 'text-[#a78bfa]',
    SHARED: 'text-[#34d399]',
  };

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-4 px-4 h-14 rounded-2xl bg-white/[0.03] border border-white/10 hover:bg-white/[0.05] transition-all">
        <div className="w-9 h-9 rounded-xl bg-[#5b96f1]/10 flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-[18px] text-[#5b96f1]">workspaces</span>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <span className="text-[14px] font-extrabold text-white truncate tracking-tight">{invite.workspaceName}</span>
            <span className={`text-[9px] font-black uppercase tracking-widest ${typeColor[invite.workspaceType] ?? 'text-[#486e9e]'}`}>
              {invite.workspaceType}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[11px] font-bold text-[#486e9e] uppercase tracking-wider">
            <span>from {invite.invitedByName}</span>
            <span className="w-1 h-1 rounded-full bg-white/10" />
            <span>{invite.role === 'WRITE' ? 'Can Edit' : 'Read Only'}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => handle('accept')}
            disabled={busy !== null}
            className="h-10 px-4 rounded-xl bg-[#10b981] text-[11px] font-black uppercase tracking-widest text-white hover:bg-[#059669] shadow-[0_4px_12px_rgba(16,185,129,0.2)] disabled:opacity-40 transition-all active:scale-95"
          >
            {busy === 'accept' ? '...' : 'Accept'}
          </button>
          <button
            onClick={() => handle('decline')}
            disabled={busy !== null}
            className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-white hover:bg-white/10 disabled:opacity-40 transition-all active:scale-95"
          >
            <span className="material-symbols-outlined text-[18px]">{busy === 'decline' ? 'more_horiz' : 'close'}</span>
          </button>
        </div>
      </div>
      {err && <p className="text-[11px] font-bold text-[#ef4444] px-4 mt-1">{err}</p>}
    </div>
  );
}

function AccountPanel({
  user,
  environments,
  onLogout,
}: {
  user: any;
  environments: { type: string; role: string }[];
  onLogout: () => void;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sharedMemberships = environments.filter(e => e.type === 'SHARED');
  const isSharedAdmin = sharedMemberships.some(e => e.role === 'ADMIN');
  const isSharedMember = sharedMemberships.length > 0;

  const deleteMode: 'blocked' | 'soft' | 'hard' = isSharedAdmin
    ? 'blocked'
    : isSharedMember
      ? 'soft'
      : 'hard';

  const handleDelete = async () => {
    if (confirmText !== 'DELETE') return;
    setDeleting(true);
    setError(null);
    try {
      await deleteMyAccount();
      onLogout();
    } catch (e: any) {
      const msg = e?.response?.data?.message ?? e?.response?.data ?? 'Failed to delete account. Please try again.';
      setError(typeof msg === 'string' ? msg : JSON.stringify(msg));
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-2xl animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="mb-8">
        <h2 className="text-[24px] font-black text-white tracking-tight mb-2 font-public-sans">Account</h2>
        <p className="text-[14px] text-[#486e9e] font-medium leading-relaxed font-public-sans">
          Manage your profile and account settings.
        </p>
      </div>

      {/* Profile info */}
      <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 mb-6">
        <div className="flex items-center gap-4">
          {user?.photoUrl ? (
            <img src={user.photoUrl} alt="avatar" className="w-14 h-14 rounded-full object-cover border border-white/10" />
          ) : (
            <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#5b96f1] to-[#8b5cf6] flex items-center justify-center">
              <span className="material-symbols-outlined text-[28px] text-white">person</span>
            </div>
          )}
          <div>
            <div className="text-[18px] font-extrabold text-white tracking-tight">
              {user?.firstName || user?.displayName || 'Unknown'}
              {user?.lastName ? ` ${user.lastName}` : ''}
            </div>
            <div className="text-[13px] text-[#486e9e] font-medium mt-0.5">{user?.email ?? '—'}</div>
          </div>
        </div>
      </div>

      {/* Danger zone */}
      <div className="p-6 rounded-2xl bg-[#ef4444]/5 border border-[#ef4444]/20">
        <div className="flex items-center gap-2 mb-4">
          <span className="material-symbols-outlined text-[20px] text-[#ef4444]">warning</span>
          <h3 className="text-[16px] font-black text-[#ef4444] tracking-tight font-public-sans uppercase">Danger Zone</h3>
        </div>

        {deleteMode === 'blocked' && (
          <div className="mb-4 p-4 rounded-xl bg-[#f59e0b]/10 border border-[#f59e0b]/20">
            <p className="text-[13px] text-[#f59e0b] font-semibold leading-relaxed">
              You are the admin of one or more shared workspaces. Before you can delete your account, you must first delete or transfer ownership of those workspaces.
            </p>
          </div>
        )}

        {deleteMode === 'soft' && (
          <div className="mb-4 p-4 rounded-xl bg-white/[0.03] border border-white/10">
            <p className="text-[13px] text-[#8a94a6] font-semibold leading-relaxed">
              You are a member of one or more shared workspaces. Deleting your account will <span className="text-white">deactivate it</span> - your data inside shared workspaces will remain accessible to other members. You will no longer be able to log in.
            </p>
          </div>
        )}

        {deleteMode === 'hard' && (
          <div className="mb-4 p-4 rounded-xl bg-white/[0.03] border border-white/10">
            <p className="text-[13px] text-[#8a94a6] font-semibold leading-relaxed">
              You only have personal workspaces. Deleting your account will <span className="text-[#ef4444]">permanently remove all your data</span> - transactions, accounts, categories, budgets, and workspaces. This cannot be undone.
            </p>
          </div>
        )}

        {!confirmOpen ? (
          <button
            onClick={() => { setConfirmOpen(true); setError(null); }}
            disabled={deleteMode === 'blocked'}
            className="flex items-center gap-2 px-4 h-10 rounded-xl bg-[#ef4444]/10 border border-[#ef4444]/20 text-[13px] font-bold text-[#ef4444] hover:bg-[#ef4444]/20 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            <span className="material-symbols-outlined text-[18px]">delete_forever</span>
            {deleteMode === 'soft' ? 'Deactivate My Account' : 'Delete My Account'}
          </button>
        ) : (
          <div className="space-y-4">
            <p className="text-[13px] text-white font-semibold">
              Type <span className="font-extrabold text-[#ef4444]">DELETE</span> to confirm:
            </p>
            <input
              autoFocus
              value={confirmText}
              onChange={e => setConfirmText(e.target.value)}
              placeholder="DELETE"
              className="w-full h-10 px-4 rounded-xl bg-white/5 border border-[#ef4444]/30 text-white text-[14px] font-semibold placeholder-white/20 outline-none focus:border-[#ef4444]/60 transition-colors"
            />
            {error && <p className="text-[12px] text-[#ef4444]">{error}</p>}
            <div className="flex items-center gap-3">
              <button
                onClick={handleDelete}
                disabled={confirmText !== 'DELETE' || deleting}
                className="flex items-center gap-2 px-4 h-10 rounded-xl bg-[#ef4444] text-[13px] font-extrabold text-white hover:bg-[#dc2626] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                {deleting ? 'Processing...' : deleteMode === 'soft' ? 'Deactivate Account' : 'Permanently Delete'}
              </button>
              <button
                onClick={() => { setConfirmOpen(false); setConfirmText(''); setError(null); }}
                disabled={deleting}
                className="px-4 h-10 rounded-xl bg-white/5 border border-white/10 text-[13px] font-bold text-white/60 hover:text-white hover:bg-white/10 disabled:opacity-40 transition-all"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
