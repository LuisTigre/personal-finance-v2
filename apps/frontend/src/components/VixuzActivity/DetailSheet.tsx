/**
 * Detail bottom sheet — same markup and classes as the mockup's #sheet.
 *
 * Wired to the API (through the editors the page passes in):
 * name and amount (pencil), tags, category, notes.
 * Tags and Goals list what is linked; "Add tag" / "Link to goal" open the
 * pickers of pre-registered tags and goals, as on /transactions.
 * The goal link is kept in the app only, as on /transactions (no API for it).
 * Edit merchant saves the name on the transaction and links it to a store.
 * Account: the chip takes the bank's colour (logo → brand → blue, lib/accountAccent) and
 * opens the account picker; the change is saved (the amount moves between the two balances).
 * Debt: an expense can pay a debt back, an income can be money borrowed (when the page passes onDebt).
 * Receipt: "Upload receipt" attaches a receipt to the transaction (when the page passes onUploadReceipt).
 * Still as in the mockup: download.
 */
import { useState } from 'react';
import { useTags } from '../../contexts/TagsContext';
import { useGoals } from '../../contexts/GoalsContext';
import type { Tag } from '../../data/tags';
import { CategoryPicker } from '../Transactions/CategoryPicker';
import { TagPicker } from '../Transactions/TagPicker';
import { GoalPicker } from '../Transactions/GoalPicker';
import { acronymSize, chipLabel, merchantTile, money } from './format';
import MerchantSheet from './MerchantSheet';
import WebLogo from '../WebLogo';
import TransferBankIcon from '../Shared/TransferBankIcon';
import { AccountPicker } from '../Transactions/AccountPicker';
import { BankMark } from '../../lib/bankInstitutions';
import { accountChipStyle, rgbToCss, useAccountAccent } from '../../lib/accountAccent';
import EditIcon from '../Shared/EditIcon';
import { DebtPicker } from '../Transactions/DebtPicker';
import type { DebtChoice } from '../../api/transactionService';
import DebtLinkNote from './DebtLinkNote';
import { useIsPlatformAdmin } from '../../contexts/AuthContext';
import { verifyStore } from '../../api/catalogService';

export interface DetailData {
  /** Unique per opened row: `tx:<id>` or `item:<parentId>:<id>`. */
  key: string;
  kind: 'tx' | 'item';
  title: string;
  meta: string;
  amount: number;
  currency: string;
  isCredit: boolean;
  date: string;
  category?: string;
  categoryId?: string;
  categoryEmoji?: string;
  account?: string;
  accountId?: string;
  accountProvider?: string;
  /** Transfers between own accounts: both banks, shown instead of a merchant logo. */
  transfer?: { fromName?: string; fromProvider?: string; toName?: string; toProvider?: string };
  /** Shown in the account picker, e.g. for a receipt line whose account is the receipt's. */
  accountNote?: string;
  merchant: string;
  merchantAcronym?: string;
  merchantLogoUrl?: string;
  merchantPrimaryColor?: string;
  merchantSecondaryColor?: string;
  /** Merchant exactly as the bank or receipt gave it, kept when the name is changed. */
  merchantRaw?: string;
  /** Store in the shared catalogue, needed to verify it. */
  storeId?: string;
  /** Verified by an admin: only an admin changes its badge, colours and logo. */
  merchantVerified?: boolean;
  tagIds: string[];
  goalId?: string;
  /** Name shown in the name editor (transaction description or item name). */
  name: string;
  notes: string;
  nameEditable: boolean;
  amountEditable: boolean;
  notesEditable: boolean;
  /** 'pay': an expense that can pay a debt back. 'borrow': an income that can be money borrowed. */
  debtSide?: 'pay' | 'borrow';
  /** The debt this transaction is linked to. */
  debt?: { id: string; name?: string };
  similar: Array<{ id: string; name: string; date: string; amount: number; currency: string; emoji?: string }>;
}

export interface DetailEditors {
  onTags: (tagIds: string[]) => Promise<void>;
  onCategory: (label: string, emoji: string, cls: string, categoryId?: string) => Promise<void>;
  onDetails: (patch: { description?: string; amount?: number }) => Promise<void>;
  /** Left-out (undefined) badge, logo and colours stay as they are on the store. */
  onMerchant: (name: string, acronym?: string, logoUrl?: string, primaryColor?: string, secondaryColor?: string) => Promise<void>;
  onNotes: (notes: string) => Promise<void>;
  onGoal: (goalId: string | undefined) => void;
  onAccount: (account: { id: string; name: string; provider?: string }) => Promise<void>;
  /** Links to a debt, or unlinks with null. Without it the Debt section is hidden. */
  onDebt?: (choice: DebtChoice | null) => Promise<void>;
}

/** Account chip in the bank's colours, as on /transactions. */
function AccountChip({ name, provider, onClick }: { name?: string; provider?: string; onClick: (e: React.MouseEvent<HTMLButtonElement>) => void }) {
  // Many accounts carry no provider; the name ("Millennium Credit Card") still identifies the bank.
  const { institution, accent } = useAccountAccent(provider || name);
  return (
    <button
      type="button"
      aria-label="Change account"
      title={name}
      className="tag-chip active"
      onClick={onClick}
      style={{ ...accountChipStyle(accent), color: '#fff', gap: 8, paddingRight: 8 }}
    >
      {institution ? (
        <BankMark institutionId={institution.id} compact />
      ) : (
        <span style={{ width: 16, height: 16, borderRadius: 5, background: 'rgba(255,255,255,0.95)', color: rgbToCss(accent), fontSize: 8, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
          {(name || '??').slice(0, 2).toUpperCase()}
        </span>
      )}
      {/* The bank logo already reads "Millennium": skip a name that only repeats it */}
      {!(institution && name && name.trim().toLowerCase() === institution.badge.toLowerCase()) && <span style={{ fontWeight: 700 }}>{name || '—'}</span>}
      <span className="material-symbols-outlined" style={{ fontSize: 16, opacity: 0.6 }}>expand_more</span>
    </button>
  );
}

const TAG_PALETTE = ['#22c55e', '#f97316', '#818cf8', '#d29922', '#ec4899', '#06b6d4'];

function tagColor(tag: Tag, index: number) {
  if (tag.hex) return tag.hex;
  const fromClass = /#([0-9a-f]{3,8})/i.exec(tag.dotColor || '');
  return fromClass ? `#${fromClass[1]}` : TAG_PALETTE[index % TAG_PALETTE.length];
}

function parseAmount(value: string) {
  const n = Number(value.replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? Math.abs(n) : NaN;
}

const icon = (children: React.ReactNode, width = 2) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);
const Plus = ({ w = 2 }: { w?: number }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" width="11" height="11"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
);

/** Mount with `key={data.key}` so edit state resets for each opened row. */
/** `inline`: rendered as the desktop right-hand panel instead of a bottom sheet. */
/** `onUploadReceipt`: shows the Receipt section (transactions only; the page leaves it out where a receipt can't be attached). */
/** `zIndex`: places the sheet above other open sheets when it is stacked on one (e.g. a goal's sheet). */
export default function DetailSheet({ data, editors, onClose, inline = false, onUploadReceipt, zIndex }: { data: DetailData | null; editors: DetailEditors; onClose: () => void; inline?: boolean; onUploadReceipt?: () => void; zIndex?: number }) {
  const { tags } = useTags();
  const { getGoalById } = useGoals();
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(data?.name ?? '');
  const [draftAmount, setDraftAmount] = useState(data ? String(data.amount) : '');
  const [notes, setNotes] = useState(data?.notes ?? '');
  const [picker, setPicker] = useState<{ kind: 'category' | 'tags' | 'goal' | 'account' | 'debt'; anchor: DOMRect; debtMode?: 'debt' | 'owed' | 'any' } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [merchantOpen, setMerchantOpen] = useState(false);
  const [merchantAnchor, setMerchantAnchor] = useState<DOMRect | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isAdmin = useIsPlatformAdmin();
  // Set after an admin verifies or unverifies here, until the list reloads.
  const [verifiedNow, setVerifiedNow] = useState<boolean | null>(null);

  if (!data) return null;
  const merchantVerified = verifiedNow ?? Boolean(data.merchantVerified);
  const merchantLocked = merchantVerified && !isAdmin;
  const original = data.merchantRaw && data.merchantRaw.trim().toLowerCase() !== data.title.trim().toLowerCase() ? data.merchantRaw : undefined;
  const tile = merchantTile(data.merchant, data.account, data.merchantAcronym, {
    primary: data.merchantPrimaryColor,
    secondary: data.merchantSecondaryColor,
  });
  const canEdit = data.nameEditable || data.amountEditable;
  const goal = data.goalId ? getGoalById(data.goalId) : undefined;

  async function run(label: string, action: () => Promise<void>) {
    setBusy(label);
    setError(null);
    try {
      await action();
      return true;
    } catch (e) {
      console.error(`Failed to save ${label}:`, e);
      setError(`Could not save ${label}.`);
      return false;
    } finally {
      setBusy(null);
    }
  }

  function toggleTag(id: string) {
    const current = data!.tagIds;
    const next = current.includes(id) ? current.filter((t) => t !== id) : [...current, id];
    void run('tags', () => editors.onTags(next));
  }

  async function saveDetails() {
    const patch: { description?: string; amount?: number } = {};
    const name = draftName.trim();
    if (data!.nameEditable && name && name !== data!.name) patch.description = name;
    if (data!.amountEditable) {
      const amount = parseAmount(draftAmount);
      if (Number.isNaN(amount)) { setError('Enter a valid amount.'); return; }
      if (amount !== data!.amount) patch.amount = amount;
    }
    if (Object.keys(patch).length === 0) { setEditing(false); return; }
    if (await run('changes', () => editors.onDetails(patch))) setEditing(false);
  }

  function saveNotes() {
    if (!data!.notesEditable || notes === data!.notes) return;
    void run('notes', () => editors.onNotes(notes));
  }

  return (
    <div className={inline ? 'sheet-inline' : 'sheet-backdrop open'} style={!inline && zIndex ? { zIndex } : undefined} onClick={(e) => { if (!inline && e.target === e.currentTarget) onClose(); }}>
      <div className={inline ? 'sheet sheet--inline' : 'sheet'}>
        {!inline && <div className="sheet-handle" />}
        {/* Hero: merchant tile (opens Edit merchant) · name · meta and date, actions on the right */}
        <div className="sheet-header sheet-hero">
          {data.transfer ? (
            // A transfer has no merchant to edit: show both banks instead.
            <span className="hero-tile" style={{ background: 'transparent', boxShadow: 'none', outline: 'none' }}>
              <TransferBankIcon
                from={{ name: data.transfer.fromName, provider: data.transfer.fromProvider }}
                to={{ name: data.transfer.toName, provider: data.transfer.toProvider }}
              />
            </span>
          ) : (
          <button type="button" className="hero-tile" title="Edit merchant" aria-label="Edit merchant" onClick={(e) => { setMerchantAnchor(e.currentTarget.getBoundingClientRect()); setMerchantOpen(true); }} style={{ background: tile.bg, color: tile.fg, fontSize: acronymSize(tile.initial), overflow: 'hidden' }}>
            <WebLogo src={data.merchantLogoUrl} fallback={tile.initial} />
          </button>
          )}
          <div className="hero-main">
            <div className="sheet-title">{data.title}</div>
            <div className="hero-meta">{[data.meta, data.date].filter(Boolean).join(' · ')}</div>
            {original && !data.transfer && (
              <div className="hero-meta" title="Name as the bank or receipt gave it" style={{ opacity: 0.75 }}>Original: {original}</div>
            )}
          </div>
          <div className="sheet-actions">
            <button
              className="sheet-action"
              aria-label={editing ? 'Save' : 'Edit'}
              title={editing ? 'Save' : 'Edit'}
              disabled={!canEdit || busy === 'changes'}
              style={{ opacity: canEdit ? 1 : 0.4, ...(editing ? { color: 'var(--accent)', background: 'rgba(91,150,241,0.15)' } : {}) }}
              onClick={() => {
                if (editing) { void saveDetails(); return; }
                setDraftName(data.name);
                setDraftAmount(String(data.amount));
                setError(null);
                setEditing(true);
              }}
            >
              {editing ? icon(<polyline points="20 6 9 17 4 12"/>, 2.5) : <EditIcon />}
            </button>
            <button className="sheet-action" onClick={onClose}>{icon(<><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></>, 2.5)}</button>
          </div>
        </div>

        {editing ? (
          <div style={{ paddingTop: 4, paddingBottom: 12 }}>
            {data.nameEditable && (
              <div className="merchant-field-row">
                <div className="merchant-field-label">Name</div>
                <input className="merchant-field-input" type="text" value={draftName} onChange={(e) => setDraftName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void saveDetails(); }} autoFocus />
              </div>
            )}
            {data.amountEditable && (
              <div className="merchant-field-row">
                <div className="merchant-field-label">Amount <span style={{ color: 'var(--text-dim)', fontSize: 9, fontWeight: 400 }}>{data.currency}</span></div>
                <input className="merchant-field-input" type="text" inputMode="decimal" value={draftAmount} onChange={(e) => setDraftAmount(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void saveDetails(); }} />
              </div>
            )}
          </div>
        ) : (
          <div className="sheet-amount-row hero-amount-row">
            <div className={`sheet-amount ${data.isCredit ? 'credit' : 'debit'}`}>{data.isCredit ? '+' : ''}{money(data.amount, data.currency)}</div>
            {/* A transfer between own accounts has no merchant to edit. */}
            {!data.transfer && (
              <button type="button" className="hero-merchant-link" onClick={(e) => { setMerchantAnchor(e.currentTarget.getBoundingClientRect()); setMerchantOpen(true); }}>Edit merchant</button>
            )}
          </div>
        )}

        {error && <div style={{ padding: '0 16px 8px', fontSize: 11, color: 'var(--red)' }}>{error}</div>}

        {/* Fields: one column in the sheet; a grid of cards in the desktop panel */}
        <div className="sheet-fields">
        <div className="sheet-sep" />
        <div className="sheet-section sec-tags">
          <div className="sheet-section-label">Tags{busy === 'tags' ? ' · Saving…' : ''}</div>
          <div className="tags-list">
            {tags.map((t, i) => ({ t, i })).filter(({ t }) => data.tagIds.includes(t.id)).map(({ t, i }) => (
              <div key={t.id} className="tag-chip active selected-tag" onClick={(e) => setPicker({ kind: 'tags', anchor: e.currentTarget.getBoundingClientRect() })}>
                <span className="tag-dot" style={{ background: tagColor(t, i) }} /> {t.label}
              </div>
            ))}
            <button className="add-tag-btn" onClick={(e) => setPicker({ kind: 'tags', anchor: e.currentTarget.getBoundingClientRect() })}><Plus /> Add tag</button>
          </div>
        </div>

        <div className="sheet-sep" />
        <div className="sheet-section sec-goals">
          <div className="sheet-section-label">Goal</div>
          <div className="tags-list">
            {goal && (
              <div className="tag-chip active selected-tag" onClick={(e) => setPicker({ kind: 'goal', anchor: e.currentTarget.getBoundingClientRect() })}>
                <span style={{ fontSize: 12, lineHeight: 1 }}>{goal.emoji || '🎯'}</span> {goal.name}
                <span aria-label="Remove goal" style={{ marginLeft: 2, color: 'var(--text-muted)', fontSize: 13, lineHeight: 1 }} onClick={(e) => { e.stopPropagation(); editors.onGoal(undefined); }}>×</span>
              </div>
            )}
            {!goal && (
              <button className="add-tag-btn" onClick={(e) => setPicker({ kind: 'goal', anchor: e.currentTarget.getBoundingClientRect() })}>
                <Plus /> Link to goal
              </button>
            )}
          </div>
        </div>

        <div className="sheet-sep" />
        <div className="sheet-section sec-category">
          <div className="sheet-section-label">Category{busy === 'category' ? ' · Saving…' : ''}</div>
          <div className="tags-list">
            {data.category ? (
              <div className="tag-chip active selected-tag" title="Change category" onClick={(e) => setPicker({ kind: 'category', anchor: e.currentTarget.getBoundingClientRect() })}>
                <span style={{ fontSize: 12, lineHeight: 1 }}>{data.categoryEmoji || '🏷️'}</span> {chipLabel(data.category)}
                <span className="material-symbols-outlined chip-caret">expand_more</span>
              </div>
            ) : (
              <button className="add-tag-btn" onClick={(e) => setPicker({ kind: 'category', anchor: e.currentTarget.getBoundingClientRect() })}>
                <Plus /> Add category
              </button>
            )}
          </div>
        </div>

        <div className="sheet-sep" />
        <div className="sheet-section sec-account">
          <div className="sheet-section-label">Account</div>
          <div className="tags-list">
            <AccountChip
              name={data.account}
              provider={data.accountProvider}
              onClick={(e) => setPicker({ kind: 'account', anchor: e.currentTarget.getBoundingClientRect() })}
            />
          </div>
        </div>

        {data.debtSide && editors.onDebt && (
          <>
            <div className="sheet-sep" />
            <div className="sheet-section sec-debt">
              <div className="sheet-section-label">Money between people?{busy === 'debt' ? ' · Saving…' : ''}</div>
              <div className="tags-list">
                {data.debt ? (
                  <div className="tag-chip active selected-tag" title="Change link" onClick={(e) => setPicker({ kind: 'debt', anchor: e.currentTarget.getBoundingClientRect(), debtMode: 'any' })}>
                    <span style={{ fontSize: 12, lineHeight: 1 }}>🤝</span> {data.debt.name || 'Debt'}
                    <span
                      role="button"
                      aria-label="Unlink debt"
                      style={{ marginLeft: 2, color: 'var(--text-muted)', fontSize: 13, lineHeight: 1 }}
                      onClick={(e) => { e.stopPropagation(); void run('debt', () => editors.onDebt!(null)); }}
                    >×</span>
                  </div>
                ) : (
                  <>
                    <button className="add-tag-btn" onClick={(e) => setPicker({ kind: 'debt', anchor: e.currentTarget.getBoundingClientRect(), debtMode: 'debt' })}>
                      <Plus /> {data.debtSide === 'pay' ? 'I paid back what I owed' : 'I borrowed this money'}
                    </button>
                    <button className="add-tag-btn" onClick={(e) => setPicker({ kind: 'debt', anchor: e.currentTarget.getBoundingClientRect(), debtMode: 'owed' })}>
                      <Plus /> {data.debtSide === 'pay' ? 'I lent this money' : 'I was paid back'}
                    </button>
                  </>
                )}
              </div>
              {data.debt && (
                <DebtLinkNote debtId={data.debt.id} name={data.debt.name} side={data.debtSide} />
              )}
            </div>
          </>
        )}

        {onUploadReceipt && (
          <>
            <div className="sheet-sep" />
            <div className="sheet-section sec-receipt">
              <div className="sheet-section-label">Receipt</div>
              <div className="goal-row" role="button" style={{ cursor: 'pointer' }} onClick={onUploadReceipt}>
                <div className="goal-emoji">📷</div>
                <div className="goal-label">Upload receipt</div>
              </div>
            </div>
          </>
        )}

        <div className="sheet-sep" />
        <div className="sheet-section sec-notes">
          <div className="sheet-section-label">Notes{busy === 'notes' ? ' · Saving…' : ''}</div>
          <textarea
            className="notes-area"
            placeholder={data.notesEditable ? 'Add details about this transaction…' : 'Notes for receipt items can’t be edited yet'}
            rows={2}
            value={notes}
            disabled={!data.notesEditable}
            onChange={(e) => setNotes(e.target.value)}
            onBlur={saveNotes}
          />
        </div>

        {data.similar.length > 0 && (
          <>
            <div className="sheet-sep" />
            <div className="sheet-section sec-similar">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <div className="sheet-section-label" style={{ marginBottom: 0 }}>Similar Transactions</div>
                <span style={{ fontSize: 11, color: 'var(--accent)', cursor: 'pointer' }}>See all</span>
              </div>
              {data.similar.map((s) => (
                <div key={s.id} className="similar-row">
                  <div className="similar-icon">{s.emoji || '🧾'}</div>
                  <div className="similar-info"><div className="similar-name">{s.name}</div><div className="similar-date">{s.date}</div></div>
                  <div className="similar-amount">{money(s.amount, s.currency)}</div>
                </div>
              ))}
            </div>
          </>
        )}
        </div>
        <div className="sheet-bottom-pad" />
      </div>

      {merchantOpen && (
        <MerchantSheet
          name={data.merchant}
          logoUrl={data.merchantLogoUrl}
          initial={tile.initial}
          bg={tile.bg}
          fg={tile.fg}
          anchor={merchantAnchor}
          onClose={() => setMerchantOpen(false)}
          original={original}
          locked={merchantLocked}
          storeId={data.storeId}
          onSave={merchantLocked ? (name) => editors.onMerchant(name) : editors.onMerchant}
          verified={merchantVerified}
          onVerify={isAdmin && data.storeId ? async (next) => {
            await verifyStore(data.storeId!, next);
            setVerifiedNow(next);
          } : undefined}
        />
      )}
      {picker?.kind === 'category' && (
        <CategoryPicker
          anchorRect={picker.anchor}
          selectedCategoryId={data.categoryId}
          selectedCategoryLabel={data.category}
          onClose={() => setPicker(null)}
          onSelect={(label, emoji, cls, categoryId) => {
            setPicker(null);
            void run('category', () => editors.onCategory(label, emoji, cls, categoryId));
          }}
        />
      )}
      {picker?.kind === 'tags' && (
        <TagPicker
          anchorRect={picker.anchor}
          selectedTagIds={data.tagIds}
          onToggle={toggleTag}
          onClearAll={() => { void run('tags', () => editors.onTags([])); }}
          onClose={() => setPicker(null)}
        />
      )}
      {picker?.kind === 'goal' && (
        <GoalPicker
          anchorRect={picker.anchor}
          selectedGoalId={data.goalId}
          onClose={() => setPicker(null)}
          onSelect={(goalId) => {
            setPicker(null);
            editors.onGoal(goalId);
          }}
        />
      )}
      {picker?.kind === 'debt' && data.debtSide && editors.onDebt && (
        <DebtPicker
          side={data.debtSide}
          mode={picker.debtMode}
          selectedDebtId={data.debt?.id}
          anchorRect={picker.anchor}
          onClose={() => setPicker(null)}
          onSelect={(choice) => {
            setPicker(null);
            void run('debt', () => editors.onDebt!(choice));
          }}
        />
      )}
      {picker?.kind === 'account' && (
        <AccountPicker
          anchorRect={picker.anchor}
          selectedAccountId={data.accountId}
          note={data.accountNote}
          onClose={() => setPicker(null)}
          onSelect={(account) => {
            setPicker(null);
            void run('account', () => editors.onAccount(account));
          }}
        />
      )}
    </div>
  );
}
