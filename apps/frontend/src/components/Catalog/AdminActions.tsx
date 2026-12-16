import type { ReactNode } from 'react';
import RoundAction, { RoundIcon } from '../Shared/RoundAction';
import EditIcon from '../Shared/EditIcon';

/**
 * The admin tabs use the app's own round actions: + adds, the pencil turns into ✓ and saves,
 * X cancels, the bin removes. Nothing here has its own text buttons.
 */

/** A list's title with its + on the right, like the app's page headers. */
export function PanelHeader({ title, count, action }: { title: string; count?: number; action?: ReactNode }) {
  return (
    <div className="flex items-center gap-2 min-h-[30px]">
      <h2 className="flex-1 text-[15px] font-semibold">
        {title}
        {count != null && <span className="ml-1.5 text-[13px] font-normal text-[#7d8590]">{count}</span>}
      </h2>
      {action}
    </div>
  );
}

export function AddAction({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <RoundAction label={label} onClick={onClick}>
      <RoundIcon name="add" />
    </RoundAction>
  );
}

/** The pencil; while editing it is the ✓ that saves. */
export function EditAction({ editing, editLabel, saveLabel = 'Save', onClick }: {
  editing: boolean;
  editLabel: string;
  saveLabel?: string;
  onClick: () => void;
}) {
  return (
    <RoundAction label={editing ? saveLabel : editLabel} active={editing} onClick={onClick}>
      {editing ? <RoundIcon name="check" /> : <EditIcon size={15} />}
    </RoundAction>
  );
}

/** ✓ on a form that adds something new. */
export function SaveAction({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <RoundAction label={label} active onClick={onClick}>
      <RoundIcon name="check" />
    </RoundAction>
  );
}

export function CancelAction({ label = 'Cancel', onClick }: { label?: string; onClick: () => void }) {
  return (
    <RoundAction label={label} onClick={onClick}>
      <RoundIcon name="close" />
    </RoundAction>
  );
}

export function RemoveAction({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <RoundAction label={label} danger onClick={onClick}>
      <RoundIcon name="delete" />
    </RoundAction>
  );
}

/** Enter in a field saves, like the ✓. */
export function HiddenSubmit() {
  return <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />;
}
