import { ArrowRight, Gem, Hammer, ScanEye, Shield, Sparkles, UserRound, UtensilsCrossed } from 'lucide-react';

const profiles = [
  { id: 'marvel', name: 'Captain Marvel', detail: 'Manager · India', Icon: Sparkles },
  { id: 'america', name: 'Captain America', detail: 'Manager · United States', Icon: Shield },
  { id: 'nick', name: 'Nick Fury', detail: 'Admin · All countries', Icon: ScanEye },
  { id: 'thanos', name: 'Thanos', detail: 'Member · India', Icon: Gem },
  { id: 'thor', name: 'Thor', detail: 'Member · India', Icon: Hammer },
  { id: 'travis', name: 'Travis', detail: 'Member · United States', Icon: UserRound },
];

export function Brand() {
  return <div className="brand"><span className="brand-icon"><UtensilsCrossed size={20} /></span><span>slooze<span className="brand-detail">kitchen</span></span></div>;
}

export function ProfileAvatar({ id, name }: { id: string; name: string }) {
  const profile = profiles.find(entry => entry.id === id);
  const Icon = profile?.Icon;
  return <span className="avatar" data-character={profile?.id} aria-hidden="true">
    {Icon ? <Icon size={19} strokeWidth={2.1} /> : name.split(' ').slice(0, 2).map(word => word[0]).join('')}
  </span>;
}

export function DemoAccounts({ onSelect, disabled = false }: {
  onSelect: (id: string) => void; disabled?: boolean;
}) {
  return <div className="account-grid">
    {profiles.map(({ id, name, detail }) => <button key={id} className="account-card" onClick={() => onSelect(id)} disabled={disabled}>
      <ProfileAvatar id={id} name={name} />
      <span className="account-card-text"><strong>{name}</strong><small>{detail}</small></span>
      <ArrowRight size={16} className="account-arrow" aria-hidden="true" />
    </button>)}
  </div>;
}
