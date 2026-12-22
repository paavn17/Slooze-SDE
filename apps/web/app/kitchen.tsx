'use client';

import { useMutation, useQuery } from '@apollo/client/react';
import {
  ArrowDown, ArrowLeft, ArrowRight, ChevronDown, CreditCard, MapPin, Minus, Plus,
  ReceiptText, Search, ShoppingBag, Utensils,
} from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';
import {
  countryName, CREATE_ORDER, ORDERS, RESTAURANTS, restaurantMoney, UPDATE_DRAFT,
  type Country, type MenuItem, type Order, type Restaurant, type Viewer,
} from './api';
import { OrderQueue } from './orders';
import { PaymentSettings } from './payments';
import { Brand, DemoAccounts } from './identity-ui';
import { Dialog } from './dialog';

type Tab = 'browse' | 'orders' | 'payments';
type Overlay = 'menu' | 'cart' | 'account';
type Cart = { restaurant: Restaurant; quantities: Record<string, number>; draftId?: string };

function Quantity({ name, count, set }: { name: string; count: number; set: (count: number) => void }) {
  if (!count) return <button className="add-button" onClick={() => set(1)} aria-label={`Add ${name}`}><Plus size={16} /> Add</button>;
  return <div className="quantity">
    <button aria-label={`Remove one ${name}`} onClick={() => set(count - 1)}><Minus size={15} /></button>
    <span aria-label={`Quantity of ${name}`}>{count}</span>
    <button aria-label={`Add one ${name}`} onClick={() => set(count + 1)} disabled={count >= 25}><Plus size={15} /></button>
  </div>;
}

export function Kitchen({ viewer, demo, busy, sessionError, onSelect, onSignOut }: {
  viewer: Viewer; demo: boolean; busy: boolean; sessionError: string;
  onSelect: (id: string) => Promise<void>; onSignOut: () => void;
}) {
  const [tab, setTab] = useState<Tab>('browse');
  const [overlay, setOverlay] = useState<Overlay>();
  const [menuId, setMenuId] = useState<string>();
  const [cart, setCart] = useState<Cart>();
  const [pendingItem, setPendingItem] = useState<{ item: MenuItem; restaurant: Restaurant }>();
  const [filter, setFilter] = useState<Country | 'all'>('all');
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<string>();
  const { data, loading, error: catalogError, refetch } = useQuery(RESTAURANTS);
  const [createOrder, createResult] = useMutation(CREATE_ORDER, { refetchQueries: [ORDERS] });
  const [updateDraft, updateResult] = useMutation(UPDATE_DRAFT, { refetchQueries: [ORDERS] });
  const restaurants = data?.restaurants ?? [];
  const menu = restaurants.find(restaurant => restaurant.id === menuId);
  const matches = restaurants.filter(restaurant =>
    (filter === 'all' || restaurant.country === filter) &&
    `${restaurant.name} ${restaurant.city} ${restaurant.cuisine} ${restaurant.menu.map(item => item.name).join(' ')}`
      .toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  );
  const cartLines = cart?.restaurant.menu.filter(item => cart.quantities[item.id] > 0) ?? [];
  const count = cartLines.reduce((sum, item) => sum + (cart?.quantities[item.id] ?? 0), 0);
  const total = cartLines.reduce((sum, item) => sum + item.price * (cart?.quantities[item.id] ?? 0), 0);
  const orderLabel = viewer.role === 'MEMBER' ? 'My orders' : 'Order queue';
  const scope = viewer.country ? countryName[viewer.country] : 'All countries';
  const saving = createResult.loading || updateResult.loading;

  function openMenu(restaurant: Restaurant) {
    setMenuId(restaurant.id);
    setPendingItem(undefined);
    setOverlay('menu');
  }

  function setQuantity(restaurant: Restaurant, item: MenuItem, quantity: number) {
    if (count > 0 && cart?.restaurant.id !== restaurant.id) {
      setPendingItem({ item, restaurant });
      return;
    }
    setCart(current => ({
      restaurant,
      draftId: current?.restaurant.id === restaurant.id ? current.draftId : undefined,
      quantities: { ...(current?.restaurant.id === restaurant.id ? current.quantities : {}), [item.id]: quantity },
    }));
  }

  function edit(order: Order) {
    const restaurant = restaurants.find(entry => entry.id === order.restaurant.id);
    if (!restaurant) return;
    const quantities = Object.fromEntries(order.items.map(item => [item.menuItemId, item.quantity]));
    setCart({ restaurant, quantities, draftId: order.id });
    openMenu(restaurant);
  }

  function go(next: Tab) {
    setTab(next);
    setMessage('');
    setSelectedOrder(undefined);
  }

  async function save() {
    if (!cart || !count || saving) return;
    setError('');
    const items = cartLines.map(item => ({ menuItemId: item.id, quantity: cart.quantities[item.id] }));
    try {
      const order = cart.draftId
        ? (await updateDraft({ variables: { id: cart.draftId, items } })).data?.updateDraft
        : (await createOrder({ variables: { restaurantId: cart.restaurant.id, items } })).data?.createOrder;
      if (!order) throw new Error('Could not save this order.');
      setCart(undefined);
      setOverlay(undefined);
      setSelectedOrder(order.id);
      setTab('orders');
      setMessage(viewer.role === 'MEMBER' ? 'Draft saved. Your Manager can check it out from the order queue.' : 'Draft saved. It’s ready for checkout.');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not save this order.');
    }
  }

  return <div className="app-shell">
    <aside className="sidebar">
      <Brand />
      <nav aria-label="Workspace">
        <button className={tab === 'browse' ? 'nav-item active' : 'nav-item'} aria-current={tab === 'browse' ? 'page' : undefined} onClick={() => go('browse')}><Utensils size={19} /> <span>Explore kitchens</span></button>
        <button className={tab === 'orders' ? 'nav-item active' : 'nav-item'} aria-current={tab === 'orders' ? 'page' : undefined} onClick={() => go('orders')}><ReceiptText size={19} /> <span>{orderLabel}</span></button>
        {viewer.role === 'ADMIN' && <button className={tab === 'payments' ? 'nav-item active' : 'nav-item'} aria-current={tab === 'payments' ? 'page' : undefined} onClick={() => go('payments')}><CreditCard size={19} /> <span>Payment methods</span></button>}
      </nav>
      <button className="profile" onClick={() => setOverlay('account')} aria-label={demo ? 'Switch demo account' : 'Account settings'}>
        <span className="avatar">{viewer.name.split(' ').slice(0, 2).map(word => word[0]).join('')}</span>
        <span className="profile-text"><strong>{viewer.name}</strong><small>{viewer.role.toLowerCase()} · {scope}</small></span>
        <ChevronDown size={16} />
      </button>
    </aside>

    <main className="workspace">
      <header className="topbar">
        <span className="location"><MapPin size={17} /> {scope}</span>
        <button className="cart-button" onClick={() => { setError(''); setOverlay('cart'); }}><ShoppingBag size={18} /> Cart <span>{count}</span></button>
      </header>
      <div className="content">
        {tab === 'browse' && <>
          <section className="hero">
            <Image src={viewer.country === 'US' ? '/food/oven.webp' : '/food/copper.webp'} alt="" width={512} height={512} priority className="hero-image" />
            <div className="hero-copy">
              <h1>What’s for<br /> <em>lunch?</em></h1>
              <p>Explore local kitchens and build an order for your team.</p>
              <a href="#kitchens" className="hero-link">Browse the menus <ArrowDown size={15} /></a>
            </div>
          </section>
          <section id="kitchens" className="kitchens">
            <div className="section-title"><div><h2>Explore kitchens</h2><p>{loading ? 'Finding kitchens…' : `${matches.length} ${matches.length === 1 ? 'kitchen' : 'kitchens'} · ${scope}`}</p></div>
              <label className="search"><Search size={18} /><input placeholder="Search kitchens or dishes" aria-label="Search kitchens or dishes" value={search} onChange={event => setSearch(event.target.value)} /></label>
            </div>
            {viewer.role === 'ADMIN' && <div className="filters" aria-label="Filter kitchens by country">
              {(['all', 'IN', 'US'] as const).map(country => <button key={country} className={filter === country ? 'filter selected' : 'filter'} aria-pressed={filter === country} onClick={() => setFilter(country)}>{country === 'all' ? 'All countries' : countryName[country]}</button>)}
            </div>}
            {catalogError && <p className="notice error" role="alert">{catalogError.message} <button onClick={() => void refetch()}>Retry</button></p>}
            {!loading && !catalogError && matches.length === 0 && <p className="empty">No kitchens match your search.</p>}
            <div className="kitchen-grid">{matches.map(restaurant => <article className="kitchen-card" key={restaurant.id}>
              <button className="card-button" onClick={() => openMenu(restaurant)} aria-label={`View menu for ${restaurant.name}`}>
                <Image src={restaurant.image} alt="" width={512} height={512} className="card-image" />
                <div className="card-body">
                  <span className="card-meta">{restaurant.cuisine} <span>·</span> {restaurant.city}</span>
                  <h3>{restaurant.name}</h3>
                  <p>{restaurant.description}</p>
                  <div className="card-link"><span>View menu</span><ArrowRight size={17} /></div>
                </div>
              </button>
            </article>)}</div>
          </section>
        </>}
        {tab === 'orders' && <>
          <div className="page-title"><h1>{orderLabel}</h1><p>{viewer.role === 'MEMBER' ? 'Track the drafts you’ve shared and their payments.' : 'Review drafts, check out, and manage your team’s orders.'}</p></div>
          {message && <p className="notice success" role="status">{message}</p>}
          <OrderQueue viewer={viewer} selected={selectedOrder} onSelect={setSelectedOrder} onEdit={edit} />
        </>}
        {tab === 'payments' && <PaymentSettings />}
      </div>
    </main>

    {overlay === 'account' && <Dialog title={demo ? 'Switch demo account' : 'Your account'} close={() => setOverlay(undefined)}>
      {sessionError && <p className="notice error" role="alert">{sessionError}</p>}
      {demo && <DemoAccounts disabled={busy} onSelect={id => void onSelect(id)} />}
      <button className="secondary signout" onClick={onSignOut}>Sign out</button>
    </Dialog>}
    {overlay === 'menu' && menu && <Dialog title={menu.name} close={() => setOverlay(undefined)} drawer>
      <Image src={menu.image} alt="" width={512} height={512} className="menu-image" />
      <p className="card-meta menu-meta">{menu.cuisine} · {menu.city}</p>
      <p className="muted">{menu.description}</p>
      {pendingItem && <div className="notice">
        <p>Start a new cart from {pendingItem.restaurant.name}? This replaces the current items.</p>
        <div className="actions"><button className="primary" onClick={() => {
          setCart({ restaurant: pendingItem.restaurant, quantities: { [pendingItem.item.id]: 1 } });
          setPendingItem(undefined);
        }}>Replace cart</button><button className="secondary" onClick={() => setPendingItem(undefined)}>Keep cart</button></div>
      </div>}
      <div className="menu-lines">{menu.menu.map(item => <div className="line" key={item.id}>
        <div><h3>{item.name}</h3><p>{item.description}</p><strong>{restaurantMoney(item.price, menu.country)}</strong></div>
        <Quantity name={item.name} count={cart?.restaurant.id === menu.id ? cart.quantities[item.id] ?? 0 : 0} set={quantity => setQuantity(menu, item, quantity)} />
      </div>)}</div>
      {count > 0 && <button className="primary wide" onClick={() => { setError(''); setOverlay('cart'); }}>View cart <ShoppingBag size={17} /></button>}
    </Dialog>}
    {overlay === 'cart' && <Dialog title={cart?.draftId ? 'Edit draft' : 'Your cart'} close={() => setOverlay(undefined)} drawer>
      {error && <p className="notice error" role="alert">{error}</p>}
      {!cart || !count ? <div className="empty"><ShoppingBag size={25} /><h3>Your cart is empty</h3><p>Add a dish from a kitchen to get started.</p>
        <button className="secondary" onClick={() => { go('browse'); setOverlay(undefined); }}><ArrowLeft size={16} /> Explore kitchens</button></div> : <>
        <h3 className="cart-kitchen">{cart.restaurant.name}</h3>
        <div className="menu-lines">{cartLines.map(item => <div className="line" key={item.id}>
          <div><h3>{item.name}</h3><strong>{restaurantMoney(item.price * cart.quantities[item.id], cart.restaurant.country)}</strong></div>
          <Quantity name={item.name} count={cart.quantities[item.id]} set={quantity => setQuantity(cart.restaurant, item, quantity)} />
        </div>)}</div>
        <div className="total"><span>Subtotal</span><strong>{restaurantMoney(total, cart.restaurant.country)}</strong></div>
        <p className="muted">{viewer.role === 'MEMBER' ? 'Save a draft for a Manager in your country to check out.' : 'Save the draft to choose a simulated payment method.'}</p>
        <button className="primary wide" onClick={() => void save()} disabled={saving}>{saving ? 'Saving…' : cart.draftId ? 'Save draft changes' : 'Save draft order'} <ArrowRight size={17} /></button>
      </>}
    </Dialog>}
  </div>;
}
