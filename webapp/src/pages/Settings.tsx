import { useState } from 'react';
import { useTags } from '../contexts/TagsContext';
import type { Tag } from '../data/tags';

export default function Settings() {
  const { tags, updateTag, deleteTag } = useTags();
  const [activeTab, setActiveTab] = useState('Features');
  const [activeSubTab, setActiveSubTab] = useState('Tags');

  return (
    <div className="flex w-full h-full bg-[#010810] font-manrope overflow-hidden">
      {/* ── Settings Sidebar ── */}
      <div className="w-64 border-r border-white/[0.05] flex flex-col pt-8">
        <div className="px-6 mb-8">
          <h1 className="text-[20px] font-extrabold text-white tracking-tight">Settings</h1>
        </div>
        
        <nav className="flex-1 space-y-1 px-3">
          <SidebarItem label="Account" icon="person" active={activeTab === 'Account'} onClick={() => setActiveTab('Account')} />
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
