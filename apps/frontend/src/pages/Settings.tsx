import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTags } from '../contexts/TagsContext';
import { useEnvironment } from '../contexts/EnvironmentContext';
import { useAuth } from '../contexts/AuthContext';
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
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'Features');
  const [activeSubTab, setActiveSubTab] = useState('Tags');

  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab) setActiveTab(tab);
  }, [searchParams]);

  return (
    <div className="flex w-full h-full bg-[#010810] font-manrope overflow-hidden">
      <div className="w-64 border-r border-white/[0.05] flex flex-col pt-8">
        <nav className="flex-1 space-y-1 px-3">
          <SidebarItem label="Account"      icon="person"          active={activeTab === 'Account'}      onClick={() => setActiveTab('Account')} />
          <SidebarItem label="Workspaces"   icon="workspaces"      active={activeTab === 'Workspaces'}   onClick={() => setActiveTab('Workspaces')} />
          <SidebarItem label="Features"     icon="extension"       active={activeTab === 'Features'}     onClick={() => setActiveTab('Features')} />
          <SidebarItem label="Data"         icon="database"        active={activeTab === 'Data'}         onClick={() => setActiveTab('Data')} />
          <SidebarItem label="Subscription" icon="card_membership" active={activeTab === 'Subscription'} onClick={() => setActiveTab('Subscription')} />
        </nav>
      </div>
      <div className="flex-1 flex flex-col overflow-hidden">
        {activeTab === 'Features' && (
          <div className="h-14 border-b border-white/[0.05] flex items-center px-8 gap-8">
            <SubNavButton label="Tags"      active={activeSubTab === 'Tags'}      onClick={() => setActiveSubTab('Tags')} />
            <SubNavButton label="Goals"     active={activeSubTab === 'Goals'}     onClick={() => setActiveSubTab('Goals')} />
            <SubNavButton label="Recurring" active={activeSubTab === 'Recurring'} onClick={() => setActiveSubTab('Recurring')} />
          </div>
        )}
        <div className="flex-1 overflow-y-auto p-8 no-scrollbar">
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
            />
          )}
          {activeTab === 'Features' && activeSubTab === 'Tags' && (
            <div className="max-w-3xl animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="mb-8">
                <h2 className="text-[24px] font-extrabold text-white tracking-tight mb-2">Tags</h2>
                <p className="text-[14px] text-[#486e9e] font-medium leading-relaxed">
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
        </div>
      </div>
    </div>
  );
}

function SidebarItem({ label, icon, active, onClick }: { label: string; icon: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 h-11 rounded-xl transition-all ${active ? 'bg-white/5 text-white' : 'text-[#486e9e] hover:bg-white/[0.02] hover:text-[#8a94a6]'}`}
    >
      <span className="material-symbols-outlined text-[20px]">{icon}</span>
      <span className="text-[14px] font-extrabold">{label}</span>
    </button>
  );
}

function SubNavButton({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`h-full border-b-2 transition-all text-[13px] font-extrabold uppercase tracking-widest ${active ? 'border-[#5b96f1] text-white' : 'border-transparent text-[#486e9e] hover:text-[#8a94a6]'}`}
    >
      {label}
    </button>
  );
}

function TagEntry({ tag, onUpdate, onDelete }: { tag: Tag; onUpdate: (u: Partial<Tag>) => void; onDelete: () => void }) {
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
            onBlur={() => { onUpdate({ label: tempLabel }); setIsEditing(false); }}
            onKeyDown={(e) => { if (e.key === 'Enter') { onUpdate({ label: tempLabel }); setIsEditing(false); } }}
          />
        ) : (
          <span className="text-[15px] font-extrabold text-white tracking-tight">{tag.label}</span>
        )}
      </div>
      <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
        <button onClick={() => setIsEditing(true)} className="w-8 h-8 rounded-lg hover:bg-white/5 flex items-center justify-center text-[#486e9e] hover:text-white transition-all">
          <span className="material-symbols-outlined text-[18px]">edit</span>
        </button>
        <button onClick={onDelete} className="w-8 h-8 rounded-lg hover:bg-[#ef4444]/10 flex items-center justify-center text-[#486e9e] hover:text-[#ef4444] transition-all">
          <span className="material-symbols-outlined text-[18px]">delete</span>
        </button>
      </div>
    </div>
  );
}

const TYPE_META: Record<string, { icon: string; color: string; label: string; description: string; locked?: boolean }> = {
  PERSONAL:     { icon: 'person',          color: 'from-[#8b5cf6] to-[#6366f1]', label: 'Personal',     description: 'My personal expenses, budgets, and accounts' },
  PROFESSIONAL: { icon: 'business_center', color: 'from-[#3b82f6] to-[#2563eb]', label: 'Professional', description: 'Business workflow (coming later)', locked: true },
  SHARED:       { icon: 'group',           color: 'from-[#10b981] to-[#059669]', label: 'Shared',       description: 'Separate goals, cards, and collaborative spending' },
};

const ACTIVE_WORKSPACE_TYPES = ['PERSONAL', 'SHARED'] as const;
const CREATABLE_WORKSPACE_TYPES = ['SHARED'] as const;
const LOCKED_WORKSPACE_TYPES  = ['PROFESSIONAL'] as const;

interface UserEnvironment { id: string; name: string; type: string; role: string; baseCurrency: string; }

function WorkspacesPanel({
  environments,
  currentEnvironmentId,
  onSwitch,
  onCreate,
  onUpdate,
  onDelete,
}: {
  environments: UserEnvironment[];
  currentEnvironmentId: string | null;
  onSwitch: (id: string) => void;
  onCreate: (name: string, type: string, baseCurrency: string) => Promise<UserEnvironment>;
  onUpdate: (id: string, name: string, type: string, baseCurrency: string) => Promise<UserEnvironment>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [showForm,    setShowForm]    = useState(false);
  const [newName,     setNewName]     = useState('');
  const [newType,     setNewType]     = useState('SHARED');
  const [newCurrency, setNewCurrency] = useState('PLN');
  const [creating,    setCreating]    = useState(false);
  const [editingId,   setEditingId]   = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [editingType, setEditingType] = useState('PERSONAL');
  const [editingCurrency, setEditingCurrency] = useState('PLN');
  const [savingId,    setSavingId]    = useState<string | null>(null);
  const [deletingId,  setDeletingId]  = useState<string | null>(null);
  const [invitingId,  setInvitingId]  = useState<string | null>(null);
  const [error,       setError]       = useState<string | null>(null);
  const [myInvites,   setMyInvites]   = useState<PendingInvitation[]>([]);
  const hasPersonalWorkspace = environments.some((env) => env.type === 'PERSONAL');

  const extractApiMessage = (err: unknown, fallback: string): string => {
    if (err instanceof Error && err.message) {
      return err.message;
    }

    const responseMessage = (err as any)?.response?.data?.message;
    if (typeof responseMessage === 'string' && responseMessage.trim().length > 0) {
      return responseMessage;
    }

    const responseError = (err as any)?.response?.data?.error;
    if (typeof responseError === 'string' && responseError.trim().length > 0) {
      return responseError;
    }

    return fallback;
  };

  useEffect(() => {
    getMyInvitations().then(setMyInvites).catch(() => {});
  }, []);

  const handleCreate = async () => {
    if (!newName.trim()) return;
    if (newType === 'PERSONAL' && hasPersonalWorkspace) {
      setError('You can only have one personal workspace.');
      return;
    }
    if (TYPE_META[newType]?.locked) {
      setError('Professional workspace is visible but locked for now.');
      return;
    }
    setCreating(true);
    setError(null);
    try {
      await onCreate(newName.trim(), newType, newCurrency);
      setNewName('');
      setNewType('SHARED');
      setNewCurrency('PLN');
      setShowForm(false);
    } catch (err) {
      setError(extractApiMessage(err, 'Failed to create workspace. Please try again.'));
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (env: UserEnvironment) => {
    if (env.type === 'PROFESSIONAL') { setError('Professional workspace is locked and cannot be changed yet.'); return; }
    setEditingId(env.id);
    setEditingName(env.name);
    setEditingType(env.type);
    setEditingCurrency(env.baseCurrency ?? 'PLN');
    setError(null);
  };

  const cancelEdit = () => { setEditingId(null); setEditingName(''); setEditingType('PERSONAL'); setEditingCurrency('PLN'); };

  const saveEdit = async () => {
    if (!editingId || !editingName.trim()) return;
    const hasOtherPersonalWorkspace = environments.some((env) => env.type === 'PERSONAL' && env.id !== editingId);
    if (editingType === 'PERSONAL' && hasOtherPersonalWorkspace) {
      setError('You can only have one personal workspace.');
      return;
    }
    if (TYPE_META[editingType]?.locked) {
      setError('Professional workspace is visible but locked for now.');
      return;
    }
    setSavingId(editingId);
    setError(null);
    try {
      await onUpdate(editingId, editingName.trim(), editingType, editingCurrency);
      cancelEdit();
    } catch (err) {
      setError(extractApiMessage(err, 'Failed to update workspace. Please try again.'));
    } finally {
      setSavingId(null);
    }
  };

  const removeWorkspace = async (env: UserEnvironment) => {
    if (env.type === 'PERSONAL') { setError('Default personal workspace cannot be deleted.'); return; }
    if (environments.length <= 1) { setError('You must keep at least one workspace.'); return; }
    const approved = window.confirm(
      `Delete workspace "${env.name}"?\n\nThis will permanently remove all workspace data and cannot be undone.`
    );
    if (!approved) return;
    setDeletingId(env.id);
    setError(null);
    try {
      await onDelete(env.id);
      if (editingId === env.id) cancelEdit();
    } catch {
      setError('Failed to delete workspace. Please try again.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="max-w-3xl animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="mb-8">
        <h2 className="text-[24px] font-extrabold text-white tracking-tight mb-2">Workspaces</h2>
        <p className="text-[14px] text-[#486e9e] font-medium leading-relaxed">
          Use Personal for your own finances and Shared for separate goals, cards, and workflows you want isolated.
          Professional stays visible as a locked option for future business features.
        </p>
      </div>

      {myInvites.length > 0 && (
        <div className="mb-6 p-4 rounded-2xl bg-[#5b96f1]/5 border border-[#5b96f1]/20">
          <div className="flex items-center gap-2 mb-3">
            <span className="material-symbols-outlined text-[18px] text-[#5b96f1]">mail</span>
            <span className="text-[13px] font-extrabold text-white">
              Workspace Invitations
              <span className="ml-2 px-1.5 py-0.5 rounded-full bg-[#5b96f1] text-[10px] font-bold text-white">{myInvites.length}</span>
            </span>
          </div>
          <div className="space-y-2">
            {myInvites.map(inv => (
              <MyInviteRow
                key={inv.token}
                invite={inv}
                onAccepted={() => setMyInvites(prev => prev.filter(i => i.token !== inv.token))}
                onDeclined={() => setMyInvites(prev => prev.filter(i => i.token !== inv.token))}
              />
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-3 mb-8">
        {environments.map(env => {
          const meta           = TYPE_META[env.type] ?? { icon: 'folder', color: 'from-[#64748b] to-[#475569]', label: env.type };
          const isActive       = env.id === currentEnvironmentId;
          const isEditing      = editingId === env.id;
          const canManage      = env.role === 'ADMIN';
          const canEditWorkspace = canManage || env.type === 'PERSONAL';
          const isProfessional = env.type === 'PROFESSIONAL';
          const isPersonal     = env.type === 'PERSONAL';
          const cannotDelete   = environments.length <= 1 || isPersonal || isProfessional;
          const cannotEdit     = isProfessional;
          const cannotSwitch   = isProfessional;
          const hasOtherPersonalWorkspace = environments.some((workspace) => workspace.type === 'PERSONAL' && workspace.id !== env.id);

          return (
            <div key={env.id} className="flex flex-col">
              <div className={`flex items-center gap-4 p-4 rounded-2xl border transition-all ${isActive ? 'bg-white/[0.04] border-white/10' : 'bg-white/[0.02] border-white/5'}`}>
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center bg-gradient-to-br ${meta.color} text-black shadow-lg flex-shrink-0`}>
                  <span className="material-symbols-outlined text-[20px]">{meta.icon}</span>
                </div>
                <div className="flex-1 min-w-0">
                  {isEditing ? (
                    <div className="space-y-2">
                      <input
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        className="w-full h-9 px-3 rounded-lg bg-white/5 border border-white/10 text-white text-[13px] font-semibold placeholder-white/20 outline-none focus:border-[#5b96f1]/50 transition-colors"
                      />
                      <div className="flex items-center gap-2">
                        {ACTIVE_WORKSPACE_TYPES.map((type) => (
                          (() => {
                            const disablePersonal = type === 'PERSONAL' && hasOtherPersonalWorkspace;
                            return (
                          <button
                            key={type}
                            onClick={() => { if (!disablePersonal) setEditingType(type); }}
                            disabled={disablePersonal}
                            title={disablePersonal ? 'You can only have one personal workspace.' : undefined}
                            className={`px-2.5 h-7 rounded-lg border text-[11px] font-bold transition-all ${editingType === type ? 'bg-white/[0.06] border-white/20 text-white' : 'bg-white/[0.02] border-white/5 text-white/50 hover:text-white/70 hover:border-white/10'} ${disablePersonal ? 'opacity-40 cursor-not-allowed hover:text-white/50 hover:border-white/5' : ''}`}
                          >
                            {TYPE_META[type].label}
                          </button>
                            );
                          })()
                        ))}
                        <div className="flex-1" />
                        {LOCKED_WORKSPACE_TYPES.map((type) => (
                          <button key={type} disabled className="px-2.5 h-7 rounded-lg border text-[11px] font-bold bg-white/[0.02] border-white/5 text-white/50 opacity-40 cursor-not-allowed">
                            {TYPE_META[type].label} (Locked)
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-1.5 mt-1.5">
                        <span className="text-[10px] font-bold text-[#486e9e] uppercase tracking-widest mr-1">Base Currency</span>
                        {(['PLN', 'EUR', 'USD', 'AOA'] as const).map(code => (
                          <button
                            key={code}
                            onClick={() => setEditingCurrency(code)}
                            className={`px-2 h-6 rounded border text-[10px] font-bold transition-all ${editingCurrency === code ? 'bg-white/[0.08] border-white/25 text-white' : 'bg-white/[0.02] border-white/5 text-white/40 hover:text-white/60'}`}
                          >
                            {code}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="text-[15px] font-extrabold text-white tracking-tight">{env.name}</div>
                      <div className="text-[11px] text-[#4e617d] font-medium mt-0.5">{meta.label} · {env.role} · {env.baseCurrency ?? 'PLN'}</div>
                    </>
                  )}
                </div>
                {isActive ? (
                  <div className="flex items-center gap-2 px-3 h-8 rounded-lg bg-[#5b96f1]/10 border border-[#5b96f1]/20 text-[12px] font-bold text-[#5b96f1]">
                    <span className="material-symbols-outlined text-[14px]">check_circle</span>
                    Active
                  </div>
                ) : (
                  <button
                    onClick={() => onSwitch(env.id)}
                    disabled={cannotSwitch}
                    className="flex items-center gap-2 px-3 h-8 rounded-lg bg-white/5 border border-white/10 text-[12px] font-bold text-white/60 hover:text-white hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                  >
                    {cannotSwitch ? 'Locked' : 'Switch'}
                  </button>
                )}
                {canEditWorkspace && !isEditing && (
                  <button
                    onClick={() => startEdit(env)}
                    disabled={cannotEdit}
                    className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 text-[14px] font-bold text-white/80 hover:text-white hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center justify-center"
                  >
                    {cannotEdit ? '🔒' : '✏️'}
                  </button>
                )}
                {canEditWorkspace && isEditing && (
                  <>
                    <button onClick={saveEdit} disabled={!editingName.trim() || savingId === env.id} className="px-3 h-8 rounded-lg bg-[#5b96f1] text-[12px] font-bold text-white hover:bg-[#4a85e0] disabled:opacity-40 transition-all">
                      {savingId === env.id ? 'Saving...' : 'Save'}
                    </button>
                    <button onClick={cancelEdit} className="px-3 h-8 rounded-lg bg-white/5 border border-white/10 text-[12px] font-bold text-white/60 hover:text-white transition-all">
                      Cancel
                    </button>
                  </>
                )}
                {canManage && !isProfessional && (
                  <button
                    onClick={() => setInvitingId(invitingId === env.id ? null : env.id)}
                    className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-all ${invitingId === env.id ? 'bg-[#5b96f1]/20 border-[#5b96f1]/40 text-[#5b96f1]' : 'bg-white/5 border-white/10 text-white/60 hover:text-white hover:bg-white/10'}`}
                  >
                    <span className="material-symbols-outlined text-[17px]">person_add</span>
                  </button>
                )}
                {canManage && (
                  <button
                    onClick={() => removeWorkspace(env)}
                    disabled={deletingId === env.id || cannotDelete}
                    className="w-8 h-8 rounded-lg bg-[#ef4444]/10 border border-[#ef4444]/20 text-[14px] font-bold hover:bg-[#ef4444]/20 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center justify-center"
                  >
                    {cannotDelete ? '🔒' : deletingId === env.id ? '⏳' : '🗑️'}
                  </button>
                )}
              </div>
              {invitingId === env.id && (
                <InvitePanel environmentId={env.id} onClose={() => setInvitingId(null)} />
              )}
            </div>
          );
        })}
      </div>

      <p className="text-[12px] text-[#ef4444]/80 mb-8">
        Warning: deleting a workspace permanently removes all its data. Personal, Professional (locked), and last remaining workspaces cannot be deleted.
      </p>

      {showForm ? (
        <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/10">
          <h3 className="text-[16px] font-extrabold text-white mb-5">New Workspace</h3>
          <div className="flex flex-col gap-4">
            <div>
              <label className="block text-[11px] font-extrabold text-[#486e9e] uppercase tracking-widest mb-2">Name</label>
              <input
                autoFocus
                value={newName}
                onChange={e => setNewName(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') handleCreate(); if (e.key === 'Escape') setShowForm(false); }}
                placeholder="e.g. Work Expenses"
                className="w-full h-11 px-4 rounded-xl bg-white/5 border border-white/10 text-white text-[14px] font-semibold placeholder-white/20 outline-none focus:border-[#5b96f1]/50 transition-colors"
              />
            </div>
            <div>
              <label className="block text-[11px] font-extrabold text-[#486e9e] uppercase tracking-widest mb-2">Type</label>
              <div className="flex items-center gap-3">
                {CREATABLE_WORKSPACE_TYPES.map((type) => {
                  const meta = TYPE_META[type];
                  const disablePersonal = type === 'PERSONAL' && hasPersonalWorkspace;
                  return (
                    <button
                      key={type}
                      onClick={() => { if (!disablePersonal) setNewType(type); }}
                      disabled={disablePersonal}
                      title={disablePersonal ? 'You can only have one personal workspace.' : undefined}
                      className={`flex items-center gap-2 px-3 h-11 rounded-xl border transition-all text-[13px] font-bold ${newType === type ? 'bg-white/[0.06] border-white/20 text-white' : 'bg-white/[0.02] border-white/5 text-white/40 hover:text-white/70 hover:border-white/10'} ${disablePersonal ? 'opacity-40 cursor-not-allowed hover:text-white/40 hover:border-white/5' : ''}`}
                    >
                      <span className="material-symbols-outlined text-[18px]">{meta.icon}</span>
                      <span className="truncate">{meta.label}</span>
                    </button>
                  );
                })}
                <div className="flex-1" />
                {LOCKED_WORKSPACE_TYPES.map((type) => {
                  const meta = TYPE_META[type];
                  return (
                    <button key={type} disabled className="flex items-center gap-2 px-3 h-11 rounded-xl border text-[13px] font-bold bg-white/[0.02] border-white/5 text-white/40 opacity-40 cursor-not-allowed">
                      <span className="material-symbols-outlined text-[18px]">{meta.icon}</span>
                      <span className="truncate">{meta.label}</span>
                      <span className="material-symbols-outlined text-[14px] ml-auto">lock</span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-2 space-y-1">
                {Object.entries(TYPE_META).map(([type, meta]) => (
                  <p key={`help-${type}`} className={`text-[11px] ${newType === type ? 'text-[#8fb7ff]' : 'text-[#4e617d]'}`}>
                    <span className="font-semibold">{meta.label}:</span> {meta.description}
                  </p>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-extrabold text-[#486e9e] uppercase tracking-widest mb-2">Base Currency</label>
              <div className="flex items-center gap-2">
                {(['PLN', 'EUR', 'USD', 'AOA'] as const).map(code => (
                  <button
                    key={code}
                    onClick={() => setNewCurrency(code)}
                    className={`px-3 h-9 rounded-lg border text-[12px] font-bold transition-all ${newCurrency === code ? 'bg-white/[0.08] border-white/25 text-white' : 'bg-white/[0.02] border-white/8 text-white/50 hover:text-white/70 hover:border-white/15'}`}
                  >
                    {code}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] text-[#4e617d]">Dashboard totals will be displayed in this currency.</p>
            </div>
            {error && <p className="text-[13px] text-[#ef4444]">{error}</p>}
            <div className="flex gap-3 pt-1">
              <button onClick={handleCreate} disabled={!newName.trim() || creating} className="flex-1 h-11 rounded-xl bg-[#5b96f1] text-[13px] font-extrabold text-white hover:bg-[#4a85e0] disabled:opacity-40 transition-all">
                {creating ? 'Creating...' : 'Create Workspace'}
              </button>
              <button onClick={() => { setShowForm(false); setNewName(''); setNewType('SHARED'); setError(null); }} className="h-11 px-5 rounded-xl bg-white/5 border border-white/10 text-[13px] font-bold text-white/60 hover:text-white transition-all">
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button onClick={() => { setNewType('SHARED'); setShowForm(true); }} className="flex items-center gap-2 px-4 h-10 rounded-xl bg-[#5b96f1]/10 border border-[#5b96f1]/20 text-[13px] font-bold text-[#5b96f1] hover:bg-[#5b96f1]/20 transition-all">
          <span className="material-symbols-outlined text-[18px]">add</span>
          Add Workspace
        </button>
      )}
    </div>
  );
}

function InvitePanel({ environmentId, onClose }: { environmentId: string; onClose: () => void }) {
  const [email,       setEmail]       = useState('');
  const [role,        setRole]        = useState<'WRITE' | 'READ'>('WRITE');
  const [sending,     setSending]     = useState(false);
  const [invitations, setInvitations] = useState<WorkspaceInvitation[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState<string | null>(null);
  const [success,     setSuccess]     = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    listWorkspaceInvitations(environmentId)
      .then(setInvitations)
      .catch(() => {})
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
      const raw = e?.response?.data?.message ?? e?.response?.data;
      setError(typeof raw === 'string' ? raw : 'Failed to send invitation.');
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
    PENDING:  'text-[#f59e0b]',
    ACCEPTED: 'text-[#10b981]',
    DECLINED: 'text-[#ef4444]',
    REVOKED:  'text-[#486e9e]',
  };

  const pending = invitations.filter(i => i.status === 'PENDING');
  const past    = invitations.filter(i => i.status !== 'PENDING');

  return (
    <div className="p-5 rounded-b-2xl bg-white/[0.02] border border-t-0 border-white/[0.07] animate-in fade-in duration-200">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[17px] text-[#5b96f1]">person_add</span>
          <span className="text-[13px] font-extrabold text-white">Invite Members</span>
        </div>
        <button onClick={onClose} className="w-7 h-7 rounded-lg flex items-center justify-center text-[#486e9e] hover:text-white hover:bg-white/5 transition-all">
          <span className="material-symbols-outlined text-[18px]">close</span>
        </button>
      </div>
      <div className="flex gap-2 mb-3">
        <input
          type="email"
          value={email}
          onChange={e => { setEmail(e.target.value); setError(null); setSuccess(null); }}
          onKeyDown={e => { if (e.key === 'Enter') handleInvite(); }}
          placeholder="colleague@email.com"
          className="flex-1 h-9 px-3 rounded-xl bg-white/5 border border-white/10 text-white text-[13px] font-medium placeholder-white/20 outline-none focus:border-[#5b96f1]/50 transition-colors"
        />
        <select value={role} onChange={e => setRole(e.target.value as 'WRITE' | 'READ')} className="h-9 px-2 rounded-xl bg-white/5 border border-white/10 text-white text-[12px] font-bold outline-none cursor-pointer">
          <option value="WRITE" className="bg-[#0d1929]">Can Edit</option>
          <option value="READ"  className="bg-[#0d1929]">Read Only</option>
        </select>
        <button onClick={handleInvite} disabled={sending || !email.trim()} className="h-9 px-4 rounded-xl bg-[#5b96f1] text-[12px] font-extrabold text-white hover:bg-[#4a85e0] disabled:opacity-40 transition-all whitespace-nowrap">
          {sending ? 'Sending...' : 'Send Invite'}
        </button>
      </div>
      {error   && <p className="text-[12px] text-[#ef4444] mb-2">{error}</p>}
      {success && <p className="text-[12px] text-[#10b981] mb-2">{success}</p>}
      {loading && <p className="text-[12px] text-[#486e9e] text-center py-2">Loading...</p>}
      {!loading && pending.length > 0 && (
        <div className="mt-3 space-y-1.5">
          <p className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-widest mb-1">Pending ({pending.length})</p>
          {pending.map(inv => (
            <div key={inv.id} className="flex items-center gap-3 px-3 h-9 rounded-xl bg-white/[0.02] border border-white/5">
              <span className="material-symbols-outlined text-[15px] text-[#f59e0b]">schedule</span>
              <span className="flex-1 text-[13px] font-semibold text-white truncate">{inv.invitedEmail}</span>
              <span className="text-[11px] text-[#486e9e]">{inv.role === 'WRITE' ? 'Can Edit' : 'Read Only'}</span>
              <button onClick={() => handleRevoke(inv)} className="w-6 h-6 rounded-lg flex items-center justify-center text-[#486e9e] hover:text-[#ef4444] hover:bg-[#ef4444]/10 transition-all">
                <span className="material-symbols-outlined text-[14px]">close</span>
              </button>
            </div>
          ))}
        </div>
      )}
      {!loading && past.length > 0 && (
        <div className="mt-3 space-y-1.5">
          <p className="text-[10px] font-extrabold text-[#486e9e] uppercase tracking-widest mb-1">History</p>
          {past.map(inv => (
            <div key={inv.id} className="flex items-center gap-3 px-3 h-9 rounded-xl bg-white/[0.02] border border-white/5 opacity-60">
              <span className="material-symbols-outlined text-[15px] text-[#486e9e]">history</span>
              <span className="flex-1 text-[12px] font-semibold text-white/70 truncate">{inv.invitedEmail}</span>
              <span className={`text-[11px] font-bold capitalize ${STATUS_COLOR[inv.status] ?? 'text-[#486e9e]'}`}>{inv.status.toLowerCase()}</span>
            </div>
          ))}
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
  const [err,  setErr]  = useState<string | null>(null);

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
    SHARED:   'text-[#34d399]',
  };

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-3 px-3 h-11 rounded-xl bg-white/[0.03] border border-white/[0.07]">
        <span className="material-symbols-outlined text-[16px] text-[#5b96f1]">workspaces</span>
        <div className="flex-1 min-w-0">
          <span className="text-[13px] font-bold text-white truncate">{invite.workspaceName}</span>
          <span className={`ml-2 text-[11px] font-semibold ${typeColor[invite.workspaceType] ?? 'text-[#486e9e]'}`}>
            {invite.workspaceType.charAt(0) + invite.workspaceType.slice(1).toLowerCase()}
          </span>
        </div>
        <span className="text-[11px] text-[#486e9e] hidden sm:block">from {invite.invitedByName}</span>
        <span className="text-[11px] text-[#486e9e]">{invite.role === 'WRITE' ? 'Can Edit' : 'Read Only'}</span>
        <button
          onClick={() => handle('accept')}
          disabled={busy !== null}
          className="h-7 px-3 rounded-lg bg-[#10b981]/15 border border-[#10b981]/30 text-[11px] font-bold text-[#10b981] hover:bg-[#10b981]/25 disabled:opacity-40 transition-all"
        >
          {busy === 'accept' ? '...' : 'Accept'}
        </button>
        <button
          onClick={() => handle('decline')}
          disabled={busy !== null}
          className="h-7 px-3 rounded-lg bg-white/5 border border-white/10 text-[11px] font-bold text-white/50 hover:text-white hover:bg-white/10 disabled:opacity-40 transition-all"
        >
          {busy === 'decline' ? '...' : 'Decline'}
        </button>
      </div>
      {err && <p className="text-[11px] text-[#ef4444] px-3">{err}</p>}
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
        <h2 className="text-[24px] font-extrabold text-white tracking-tight mb-2">Account</h2>
        <p className="text-[14px] text-[#486e9e] font-medium leading-relaxed">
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
          <h3 className="text-[16px] font-extrabold text-[#ef4444] tracking-tight">Danger Zone</h3>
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