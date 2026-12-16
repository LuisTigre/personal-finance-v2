import { useEffect, useState } from 'react';
import { listPlatformSettings, updatePlatformSetting, type PlatformSetting } from '../../api/catalogService';
import { CancelAction, EditAction, HiddenSubmit, PanelHeader } from './AdminActions';

const INPUT = 'h-10 w-24 bg-white/5 border border-white/10 rounded-lg px-2.5 text-sm text-white text-center focus:outline-none focus:border-[#5b96f1]/50';

function errorText(e: unknown, fallback: string): string {
  return (e as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback;
}

/**
 * Values that change how the app behaves for everyone, without a deploy. Today: when other
 * people's prices may show in the price comparison.
 */
export default function SettingsPanel() {
  const [settings, setSettings] = useState<PlatformSetting[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    listPlatformSettings()
      .then((next) => { if (live) setSettings(next); })
      .catch(() => { if (live) setError('Could not load the settings.'); });
    return () => { live = false; };
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <PanelHeader title="Price comparison" />
      <p className="-mt-2 text-[12px] text-[#7d8590]">Other people's purchases only show as a typical price, never one by one.</p>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <div className="flex flex-col gap-2">
        {(settings ?? []).map((s) => (
          <SettingRow key={s.key} setting={s} onSaved={(next) => setSettings((all) => (all ?? []).map((x) => (x.key === next.key ? next : x)))} />
        ))}
      </div>
    </div>
  );
}

function SettingRow({ setting, onSaved }: { setting: PlatformSetting; onSaved: (next: PlatformSetting) => void }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(String(setting.value));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (busy) return;
    const next = Number(value);
    if (!Number.isInteger(next) || next < setting.min || next > setting.max) {
      setError(`Use a whole number from ${setting.min} to ${setting.max}.`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      onSaved(await updatePlatformSetting(setting.key, next));
      setEditing(false);
    } catch (e) {
      setError(errorText(e, 'Could not save.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-white/10 bg-[#0d1117] p-3">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-semibold">{setting.label}</div>
          <div className="text-[12px] text-[#7d8590]">
            {setting.value === setting.defaultValue ? 'Default' : `Default ${setting.defaultValue}`} · {setting.min} to {setting.max}
          </div>
        </div>
        {!editing && <span className="text-[18px] font-semibold tabular-nums">{setting.value}</span>}
        <EditAction
          editing={editing}
          editLabel={`Edit ${setting.label}`}
          saveLabel={`Save ${setting.label}`}
          onClick={() => { if (editing) void save(); else { setValue(String(setting.value)); setError(null); setEditing(true); } }}
        />
        {editing && <CancelAction onClick={() => { setEditing(false); setError(null); }} />}
      </div>
      <p className="mt-2 text-[12px] text-[#7d8590]">{setting.description}</p>
      {editing && (
        <form className="mt-3" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <input
            autoFocus
            inputMode="numeric"
            value={value}
            aria-label={setting.label}
            onChange={(e) => setValue(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))}
            className={INPUT}
          />
          <HiddenSubmit />
        </form>
      )}
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
    </div>
  );
}
