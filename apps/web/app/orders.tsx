'use client';

import { useMutation, useQuery } from '@apollo/client/react';
import { ArrowRight, CreditCard, ReceiptText, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { CANCEL, CHECKOUT, CHECKOUT_METHODS, countryName, money, ORDERS, type Order, type Viewer } from './api';
import { Dialog } from './dialog';

const statusLabel = { DRAFT: 'Draft', PAID: 'Paid', CANCELED: 'Canceled' };
const date = (value: string) => new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

export function OrderQueue({ viewer, selected, onSelect, onEdit }: {
  viewer: Viewer; selected?: string; onSelect: (id?: string) => void; onEdit: (order: Order) => void;
}) {
  const { data, loading, error, refetch } = useQuery(ORDERS, { fetchPolicy: 'cache-and-network' });
  const [status, setStatus] = useState<Order['status'] | 'all'>('all');
  const order = data?.orders.find(entry => entry.id === selected);
  const visible = data?.orders.filter(entry => status === 'all' || entry.status === status) ?? [];

  return <>
    <div className="order-tools">
      <div className="filters" aria-label="Filter orders by status">
        {(['all', 'DRAFT', 'PAID', 'CANCELED'] as const).map(option =>
          <button key={option} className={status === option ? 'filter selected' : 'filter'} aria-pressed={status === option} onClick={() => setStatus(option)}>
            {option === 'all' ? 'All orders' : statusLabel[option]}
          </button>,
        )}
      </div>
      <button className="secondary" onClick={() => void refetch()} disabled={loading}><RefreshCw size={15} /> Refresh</button>
    </div>
    {error && <p className="notice error" role="alert">{error.message}</p>}
    {loading && !data && <p role="status">Loading orders…</p>}
    {!loading && !error && !visible.length && <div className="empty"><ReceiptText size={28} /><h2>No {status === 'all' ? '' : statusLabel[status].toLowerCase() + ' '}orders yet</h2>
      <p>{status === 'all' ? 'Saved drafts and completed orders will appear here.' : 'Choose another status to see more orders.'}</p></div>}
    <div className="order-list">{visible.map(entry => <button className="order-row" key={entry.id} onClick={() => onSelect(entry.id)}>
      <span className="list-icon"><ReceiptText size={20} /></span>
      <span className="list-name"><strong>{entry.restaurant.name}</strong><small>{entry.creator.name} · {date(entry.createdAt)} · {countryName[entry.restaurant.country]}</small></span>
      <span className={`status ${entry.status.toLowerCase()}`}>{statusLabel[entry.status]}</span>
      <strong>{money(entry.total, entry.currency)}</strong><ArrowRight size={17} />
    </button>)}</div>
    {order && <OrderDetail key={order.id} order={order} viewer={viewer} close={() => onSelect()} edit={() => { onSelect(); onEdit(order); }} />}
  </>;
}

function OrderDetail({ order, viewer, close, edit }: {
  order: Order; viewer: Viewer; close: () => void; edit: () => void;
}) {
  const canApprove = viewer.role !== 'MEMBER';
  const isDraft = order.status === 'DRAFT';
  const { data, loading: loadingMethods, error: methodsError } = useQuery(CHECKOUT_METHODS, { skip: !canApprove || !isDraft, fetchPolicy: 'network-only' });
  const [checkout, checkoutState] = useMutation(CHECKOUT);
  const [cancel, cancelState] = useMutation(CANCEL);
  const [method, setMethod] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState('');
  const methods = data?.checkoutPaymentMethods.filter(entry => entry.country === order.restaurant.country) ?? [];
  const chosen = methods.find(entry => entry.id === method)?.id ?? methods[0]?.id ?? '';
  const busy = checkoutState.loading || cancelState.loading;

  async function act(action: 'pay' | 'cancel') {
    setError('');
    try {
      if (action === 'pay') {
        await checkout({ variables: { id: order.id, methodId: chosen } });
      } else {
        await cancel({ variables: { id: order.id } });
      }
      setConfirmCancel(false);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not update this order.');
    }
  }

  return <Dialog title={order.restaurant.name} close={close} drawer>
    <div className="order-meta"><span className={`status ${order.status.toLowerCase()}`}>{statusLabel[order.status]}</span><span>{order.creator.name} · {countryName[order.restaurant.country]}</span></div>
    <div className="menu-lines">{order.items.map(item => <div className="line" key={item.menuItemId}>
      <div><h3>{item.name}</h3><p>Quantity {item.quantity}</p></div><strong>{money(item.unitPrice * item.quantity, order.currency)}</strong>
    </div>)}</div>
    <div className="total"><span>Total</span><strong>{money(order.total, order.currency)}</strong></div>
    {order.payment && <div className="notice"><CreditCard size={19} /><div><strong>{order.payment.refundedAt ? 'Simulated refund recorded' : 'Simulated payment recorded'}</strong>
      <p>{order.payment.label} · •••• {order.payment.last4}</p></div></div>}
    {isDraft && canApprove && <div className="stack checkout">
      {loadingMethods && <p role="status">Loading payment methods…</p>}
      {methodsError && <p className="notice error" role="alert">{methodsError.message}</p>}
      {!loadingMethods && !methodsError && !methods.length && <p className="notice">Ask an Admin to add an active payment method for this country.</p>}
      {!!methods.length && <label>Demo payment method<select value={chosen} onChange={event => setMethod(event.target.value)}>
        {methods.map(entry => <option key={entry.id} value={entry.id}>{entry.label} · •••• {entry.last4}</option>)}
      </select></label>}
      <button className="primary wide" disabled={busy || !chosen} onClick={() => void act('pay')}>Simulate payment <ArrowRight size={17} /></button>
    </div>}
    {isDraft && !canApprove && <p className="notice">A Manager from your country can check out this draft.</p>}
    {error && <p className="notice error" role="alert">{error}</p>}
    <div className="actions detail-actions">
      {isDraft && order.creator.id === viewer.id && <button className="secondary" onClick={edit}>Edit draft</button>}
      {canApprove && order.status !== 'CANCELED' && !confirmCancel && <button className="danger-button" onClick={() => setConfirmCancel(true)} disabled={busy}>Cancel order</button>}
    </div>
    {confirmCancel && <div className="notice cancel-confirm">
      <p>{order.status === 'PAID' ? 'Cancel this order and record a simulated refund?' : 'Cancel this draft order?'}</p>
      <div className="actions"><button className="danger-button" onClick={() => void act('cancel')} disabled={busy}>Confirm cancellation</button>
        <button className="secondary" onClick={() => setConfirmCancel(false)} disabled={busy}>Keep order</button></div>
    </div>}
  </Dialog>;
}
