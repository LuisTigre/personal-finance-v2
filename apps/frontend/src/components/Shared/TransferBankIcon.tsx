/**
 * Icon for a transfer between the user's own accounts: there is no merchant,
 * so it shows both banks' logos, the one the money left (top left) and the
 * one it went to (bottom right, in front). A bank with no logo shows its
 * initials in its brand colour.
 */
import { displayAcronym, findInstitution, useBankCatalog } from '../../lib/bankInstitutions';
import WebLogo from '../WebLogo';

interface Side {
  name?: string;
  provider?: string;
}

function BankTile({ side, className }: { side: Side; className: string }) {
  const banks = useBankCatalog();
  const institution = findInstitution(banks, side.provider) ?? findInstitution(banks, side.name);
  const letters = institution
    ? displayAcronym(institution.displayName, institution.badge)
    : (side.name || '?').trim().slice(0, 1).toUpperCase();
  const logo = institution?.logoFile;
  return (
    <span
      className={`absolute flex items-center justify-center overflow-hidden rounded-[7px] font-extrabold leading-none ${className}`}
      style={{
        // A logo fills the tile as it is (no white frame); without one, the brand colour.
        background: logo ? 'transparent' : institution?.brandColor || '#334155',
        color: '#fff',
        fontSize: letters.length > 2 ? 8 : 11,
        // A ring in the page colour keeps the front tile readable where they overlap.
        boxShadow: '0 0 0 1.5px var(--bg, #0d1117)',
      }}
      title={institution?.displayName || side.name}
    >
      <WebLogo src={logo} fallback={letters} style={{ borderRadius: 5 }} />
    </span>
  );
}

export default function TransferBankIcon({ from, to }: { from: Side; to: Side }) {
  return (
    <span className="relative block w-full h-full" aria-label={`${from.name || 'Account'} to ${to.name || 'account'}`}>
      <BankTile side={from} className="left-0 top-0 w-[68%] h-[68%]" />
      <BankTile side={to} className="right-0 bottom-0 w-[68%] h-[68%]" />
    </span>
  );
}

