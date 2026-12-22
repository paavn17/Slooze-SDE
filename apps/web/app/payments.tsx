'use client';

import { useMutation, useQuery } from '@apollo/client/react';
import { CreditCard, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ADD_METHOD, countryName, PAYMENT_METHODS, UPDATE_METHOD, type Country, type PaymentMethod } from './api';
import { Dialog } from './dialog';

export function PaymentSettings() {
  const { data, loading, error } = useQuery(PAYMENT_METHODS, { fetchPolicy: 'cache-and-network' });
  const [editing, setEditing] = useState<PaymentMethod | 'new'>();
  return <>
    <div className="page-title title-action"><div><h1>Payment methods</h1><p>Manage the simulated methods available at checkout.</p></div>
      <button className="primary" onClick={() => setEditing('new')}><Plus size={17} /> Add method</button></div>
    {error && <p className="notice error" role="alert">{error.message}</p>}
    {loading && !data && <p role="status">Loading payment methods…</p>}
    {!loading && !error && !data?.paymentMethods.length && <p className="empty">No payment methods yet.</p>}
    <div className="order-list">{data?.paymentMethods.map(method => <button key={method.id} className="order-row method-row" onClick={() => setEditing(method)}>
      <span className="list-icon"><CreditCard size={20} /></span>
      <span className="list-name"><strong>{method.label}</strong><small>{countryName[method.country]} · •••• {method.last4}</small></span>
      <span className={`status ${method.active ? 'paid' : 'canceled'}`}>{method.active ? 'Active' : 'Inactive'}</span>
      <span>Edit</span>
    </button>)}</div>
    {editing && <MethodEditor method={editing === 'new' ? undefined : editing} close={() => setEditing(undefined)} />}
  </>;
}

function MethodEditor({ method, close }: { method?: PaymentMethod; close: () => void }) {
  const [error, setError] = useState('');
  const [add, adding] = useMutation(ADD_METHOD, { refetchQueries: [PAYMENT_METHODS], awaitRefetchQueries: true });
  const [update, updating] = useMutation(UPDATE_METHOD, { refetchQueries: [PAYMENT_METHODS], awaitRefetchQueries: true });
  const busy = adding.loading || updating.loading;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input = {
      country: form.get('country') as Country,
      label: String(form.get('label')),
      last4: String(form.get('last4')),
      active: form.has('active'),
    };
    setError('');
    try {
      if (method) await update({ variables: { id: method.id, input } });
      else await add({ variables: { input } });
      close();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not save this method.');
    }
  }

  return <Dialog title={method ? 'Edit demo method' : 'Add demo method'} close={close}>
    {error && <p className="notice error" role="alert">{error}</p>}
    <form className="stack" onSubmit={save}>
      <label>Label<input name="label" defaultValue={method?.label} placeholder="Team lunch wallet" minLength={2} maxLength={60} required /></label>
      <label>Country<select name="country" defaultValue={method?.country ?? 'IN'}><option value="IN">India</option><option value="US">United States</option></select></label>
      <label>Four demo digits<input name="last4" defaultValue={method?.last4} placeholder="1234" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} required /></label>
      <label className="checkbox"><input type="checkbox" name="active" defaultChecked={method?.active ?? true} /> Available at checkout</label>
      <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save method'}</button>
    </form>
  </Dialog>;
}
