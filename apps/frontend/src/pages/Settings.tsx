import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTags } from '../contexts/TagsContext';
import { useEnvironment } from '../contexts/EnvironmentContext';
import type { Tag } from '../data/tags';

export default function Settings() {
  const { tags, updateTag, deleteTag } = useTags();
  const { environments, currentEnvironment, setCurrentEnvironmentId, createEnvironment, updateEnvironment, deleteEnvironment } = useEnvironment();
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'Features');
  const [activeSubTab, setActiveSubTab] = useState('Tags');

  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab) setActiveTab(tab);
  }, [searchParams]);

  return (
    <div className="flex w-full h-full bg-[#010810] font-manrope overflow-hidden">
      {/* ── Settings Sidebar ── */}
      <div className="w-64 border-r border-white/[0.05] flex flex-col pt-8">
        <div className="px-6 mb-8">
          <h1 className="text-[20px] font-extrabold text-white tracking-tight">Settings</h1>
        </div>
        
        <nav className="flex-1 space-y-1 px-3">
          <SidebarItem label="Account" icon="person" active={activeTab === 'Account'} onClick={() => setActiveTab('Account')} />
          <SidebarItem label="Workspaces" icon="workspaces" active={activeTab === 'Workspaces'} onClick={() => setActiveTab('Workspaces')} />
          <SidebarItem label="Features" icon="extension" active={activeTab === 'Features'} onClick={() => setActiveTab('Features')} />
          <SidebarItem label="Data" icon="database" active={activeTab === 'Data'} onClick={() => setActiveTab('Data')} />
          <SidebarItem label="Subscription" icon="card_membership" active={activeTab === 'Subscription'} onClick={() => setActiveTab('Subscription')} />
        </nav>
      </div>

      {/* ── Main Content Area ── */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Sub-navigation (if Features) */}
        {activeTab === 'Features' && (
          <div className="h-14 border-b border-white/[0.05] flex items-center px-8 gap-8">
            <SubNavButton label="Tags" active={activeSubTab === 'Tags'} onClick={() => setActiveSubTab('Tags')} />
            <SubNavButton label="Goals" active={activeSubTab === 'Goals'} onClick={() => setActiveSubTab('Goals')} />
            <SubNavButton label="Recurring" active={activeSubTab === 'Recurring'} onClick={() => setActiveSubTab('Recurring')} />
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-8 no-scrollbar">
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

const TYPE_META: Record<string, { icon: string; color: string; label: string }> = {
  PERSONAL:     { icon: 'person',          color: 'from-[#8b5cf6] to-[#6366f1]', label: 'Personal' },
  PROFESSIONAL: { icon: 'business_center', color: 'from-[#3b82f6] to-[#2563eb]', label: 'Professional' },
  SHARED:       { icon: 'group',           color: 'from-[#10b981] to-[#059669]', label: 'Shared' },
};

interface UserEnvironment { id: string; name: string; type: string; role: string; }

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
  onCreate: (name: string, type: string) => Promise<UserEnvironment>;
  onUpdate: (id: string, name: string, type: string) => Promise<UserEnvironment>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [showForm, setShowForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState('PERSONAL');
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [editingType, setEditingType] = useState('PERSONAL');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async () => {
    if (!newName.trim()) return;
    setCreating(true);
    setError(null);
    try {
      await onCreate(newName.trim(), newType);
      setNewName('');
      setNewType('PERSONAL');
      setShowForm(false);
    } catch {
      setError('Failed to create workspace. Please try again.');
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (env: UserEnvironment) => {
    if (env.type === 'PERSONAL') {
      setError('Default personal workspace cannot be modified.');
      return;
    }

    setEditingId(env.id);
    setEditingName(env.name);
    setEditingType(env.type);
    setError(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingName('');
    setEditingType('PERSONAL');
  };

  const saveEdit = async () => {
    if (!editingId || !editingName.trim()) return;
    setSavingId(editingId);
    setError(null);
    try {
      await onUpdate(editingId, editingName.trim(), editingType);
      cancelEdit();
    } catch {
      setError('Failed to update workspace. Please try again.');
    } finally {
      setSavingId(null);
    }
  };

  const removeWorkspace = async (env: UserEnvironment) => {
    if (env.type === 'PERSONAL') {
      setError('Default personal workspace cannot be deleted.');
      return;
    }

    if (environments.length <= 1) {
      setError('You must keep at least one workspace.');
      return;
    }

    const approved = window.confirm(
      `Delete workspace "${env.name}"?\n\nThis will permanently remove all workspace data (accounts, transactions, categories, budgets) and cannot be undone.`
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
          Workspaces let you separate finances by context — personal, work, or shared. Each workspace has its own accounts, transactions, and budgets.
        </p>
      </div>

      <div className="grid gap-3 mb-8">
        {environments.map(env => {
          const meta = TYPE_META[env.type] ?? { icon: 'folder', color: 'from-[#64748b] to-[#475569]', label: env.type };
          const isActive = env.id === currentEnvironmentId;
          const isEditing = editingId === env.id;
          const canManage = env.role === 'ADMIN';
          const cannotDeleteLast = environments.length <= 1;
          const cannotDeletePersonal = env.type === 'PERSONAL';
          const cannotDelete = cannotDeleteLast || cannotDeletePersonal;
          const cannotEditPersonal = env.type === 'PERSONAL';
          return (
            <div
              key={env.id}
              className={`flex items-center gap-4 p-4 rounded-2xl border transition-all ${isActive ? 'bg-white/[0.04] border-white/10' : 'bg-white/[0.02] border-white/5'}`}
            >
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
                    <div className="flex gap-2">
                      {Object.entries(TYPE_META).map(([type, itemMeta]) => (
                        <button
                          key={type}
                          onClick={() => setEditingType(type)}
                          className={`px-2.5 h-7 rounded-lg border text-[11px] font-bold transition-all ${editingType === type ? 'bg-white/[0.06] border-white/20 text-white' : 'bg-white/[0.02] border-white/5 text-white/50 hover:text-white/70 hover:border-white/10'}`}
                        >
                          {itemMeta.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="text-[15px] font-extrabold text-white tracking-tight">{env.name}</div>
                    <div className="text-[11px] text-[#4e617d] font-medium mt-0.5">{meta.label} · {env.role}</div>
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
                  className="flex items-center gap-2 px-3 h-8 rounded-lg bg-white/5 border border-white/10 text-[12px] font-bold text-white/60 hover:text-white hover:bg-white/10 transition-all"
                >
                  Switch
                </button>
              )}
              {canManage && !isEditing && (
                <button
                  onClick={() => startEdit(env)}
                  disabled={cannotEditPersonal}
                  title={cannotEditPersonal ? 'Personal workspace cannot be edited' : 'Edit workspace'}
                  className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 text-[14px] font-bold text-white/80 hover:text-white hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                >
                  {cannotEditPersonal ? '🔒' : '✏️'}
                </button>
              )}
              {canManage && isEditing && (
                <>
                  <button
                    onClick={saveEdit}
                    disabled={!editingName.trim() || savingId === env.id}
                    className="px-3 h-8 rounded-lg bg-[#5b96f1] text-[12px] font-bold text-white hover:bg-[#4a85e0] disabled:opacity-40 transition-all"
                  >
                    {savingId === env.id ? 'Saving…' : 'Save'}
                  </button>
                  <button
                    onClick={cancelEdit}
                    className="px-3 h-8 rounded-lg bg-white/5 border border-white/10 text-[12px] font-bold text-white/60 hover:text-white transition-all"
                  >
                    Cancel
                  </button>
                </>
              )}
              {canManage && (
                <button
                  onClick={() => removeWorkspace(env)}
                  disabled={deletingId === env.id || cannotDelete}
                  title={cannotDeletePersonal ? 'Personal workspace cannot be deleted' : cannotDeleteLast ? 'At least one workspace must remain' : undefined}
                  className="w-8 h-8 rounded-lg bg-[#ef4444]/10 border border-[#ef4444]/20 text-[14px] font-bold hover:bg-[#ef4444]/20 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                >
                  {cannotDelete ? '🔒' : deletingId === env.id ? '⏳' : '🗑️'}
                </button>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-[12px] text-[#ef4444]/80 mb-8">
        Warning: deleting a workspace permanently removes all its data. Personal and last remaining workspaces cannot be deleted.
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
              <div className="flex gap-3">
                {Object.entries(TYPE_META).map(([type, meta]) => (
                  <button
                    key={type}
                    onClick={() => setNewType(type)}
                    className={`flex-1 flex items-center gap-2 px-3 h-11 rounded-xl border transition-all text-[13px] font-bold ${newType === type ? 'bg-white/[0.06] border-white/20 text-white' : 'bg-white/[0.02] border-white/5 text-white/40 hover:text-white/70 hover:border-white/10'}`}
                  >
                    <span className="material-symbols-outlined text-[18px]">{meta.icon}</span>
                    {meta.label}
                  </button>
                ))}
              </div>
            </div>
            {error && <p className="text-[13px] text-[#ef4444]">{error}</p>}
            <div className="flex gap-3 pt-1">
              <button
                onClick={handleCreate}
                disabled={!newName.trim() || creating}
                className="flex-1 h-11 rounded-xl bg-[#5b96f1] text-[13px] font-extrabold text-white hover:bg-[#4a85e0] disabled:opacity-40 transition-all"
              >
                {creating ? 'Creating…' : 'Create Workspace'}
              </button>
              <button
                onClick={() => { setShowForm(false); setNewName(''); setError(null); }}
                className="h-11 px-5 rounded-xl bg-white/5 border border-white/10 text-[13px] font-bold text-white/60 hover:text-white transition-all"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-4 h-10 rounded-xl bg-[#5b96f1]/10 border border-[#5b96f1]/20 text-[13px] font-bold text-[#5b96f1] hover:bg-[#5b96f1]/20 transition-all"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          Add Workspace
        </button>
      )}
    </div>
  );
}
