import { ArrowRight, UtensilsCrossed } from 'lucide-react';

const profiles = [
  ['marvel', 'Captain Marvel', 'Manager · India'],
  ['america', 'Captain America', 'Manager · United States'],
  ['nick', 'Nick Fury', 'Admin · All countries'],
  ['thanos', 'Thanos', 'Member · India'],
  ['thor', 'Thor', 'Member · India'],
  ['travis', 'Travis', 'Member · United States'],
];

export function Brand() {
  return <div className="brand"><span className="brand-icon"><UtensilsCrossed size={20} /></span><span>slooze<span className="brand-detail">kitchen</span></span></div>;
}

export function DemoAccounts({ onSelect, disabled = false }: {
  onSelect: (id: string) => void; disabled?: boolean;
}) {
  return <div className="account-grid">
    {profiles.map(([id, name, detail]) => <button key={id} className="account-card" onClick={() => onSelect(id)} disabled={disabled}>
      <span><strong>{name}</strong><small>{detail}</small></span><ArrowRight size={16} />
    </button>)}
  </div>;
}
