import assert from 'node:assert/strict';
import { test } from 'node:test';

const url = process.env.GRAPHQL_TEST_URL ?? 'http://127.0.0.1:4001/graphql';
const orderFields = 'id status total currency restaurant { id country } creator { id } payment { label last4 refundedAt }';
const orderArgs = '$restaurantId: String!, $items: [OrderLineInput!]!';
const create = `mutation (${orderArgs}) { createOrder(restaurantId: $restaurantId, items: $items) { ${orderFields} } }`;
const checkout = `mutation ($id: String!, $methodId: String!) { checkoutOrder(id: $id, methodId: $methodId) { ${orderFields} } }`;
const cancel = `mutation ($id: String!) { cancelOrder(id: $id) { ${orderFields} } }`;

async function request(query, token, variables = {}) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(10_000),
  });
  return response.json();
}

async function ok(query, token, variables) {
  const { data, errors } = await request(query, token, variables);
  assert.equal(errors, undefined, JSON.stringify(errors));
  return data;
}

async function denied(query, token, variables, pattern = /unavailable|Only |Sign in/) {
  const { errors } = await request(query, token, variables);
  assert.ok(errors?.length, 'Operation should have returned an error');
  assert.match(errors[0].message, pattern);
}

async function signIn(id) {
  return (await ok('mutation ($id: String!) { demoSignIn(profileId: $id) }', null, { id })).demoSignIn;
}

test('reviewer workflow enforces roles, country, ownership, and payment state', async () => {
  const [admin, indiaManager, usManager, indiaMember, indiaPeer, usMember] =
    await Promise.all(['nick', 'marvel', 'america', 'thanos', 'thor', 'travis'].map(signIn));

  const catalog = 'query { restaurants { id country menu { id } } }';
  await denied(catalog);
  for (const [token, country] of [[indiaManager, 'IN'], [indiaMember, 'IN'], [usManager, 'US'], [usMember, 'US']]) {
    const { restaurants } = await ok(catalog, token);
    assert.equal(restaurants.length, 3);
    assert.ok(restaurants.every(row => row.country === country && row.menu.length === 3));
  }
  assert.equal((await ok(catalog, admin)).restaurants.length, 6);

  const restaurant = 'query ($id: String!) { restaurant(id: $id) { id menu { id } } }';
  await denied(restaurant, indiaManager, { id: 'smash' });
  await denied(restaurant, usMember, { id: 'copper' });

  const items = [{ menuItemId: 'copper-1', quantity: 2 }];
  await denied(create, usMember, { restaurantId: 'copper', items });
  await denied(create, indiaMember, { restaurantId: 'copper', items: [{ menuItemId: 'smash-1', quantity: 1 }] }, /no longer available/);

  const { createOrder: draft } = await ok(create, indiaMember, { restaurantId: 'copper', items });
  assert.equal(draft.status, 'DRAFT');
  assert.equal(draft.currency, 'INR');
  assert.equal(draft.total, 73800);

  const { updateDraft } = await ok(
    'mutation ($id: String!, $items: [OrderLineInput!]!) { updateDraft(id: $id, items: $items) { total } }',
    indiaMember, { id: draft.id, items: [{ menuItemId: 'copper-1', quantity: 1 }] },
  );
  assert.equal(updateDraft.total, 36900);

  const order = 'query ($id: String!) { order(id: $id) { id } }';
  await denied(order, usManager, { id: draft.id });
  await denied(order, indiaPeer, { id: draft.id });
  await denied(checkout, indiaMember, { id: draft.id, methodId: 'demo-in' });
  await denied(cancel, indiaMember, { id: draft.id });
  await denied(cancel, usManager, { id: draft.id });
  await denied(checkout, indiaManager, { id: draft.id, methodId: 'demo-us' });

  const { createOrder: usDraft } = await ok(create, usMember, {
    restaurantId: 'smash',
    items: [{ menuItemId: 'smash-1', quantity: 1 }],
  });
  assert.equal(usDraft.currency, 'USD');
  await denied(order, indiaManager, { id: usDraft.id });
  await denied(checkout, indiaManager, { id: usDraft.id, methodId: 'demo-us' });
  assert.equal((await ok(checkout, admin, { id: usDraft.id, methodId: 'demo-us' })).checkoutOrder.status, 'PAID');

  const listed = (await ok('query { orders { id } }', indiaManager)).orders;
  assert.ok(listed.some(row => row.id === draft.id));

  const charge = { id: draft.id, methodId: 'demo-in' };
  const concurrent = await Promise.all([request(checkout, indiaManager, charge), request(checkout, indiaManager, charge)]);
  assert.ok(concurrent.some(result => result.data?.checkoutOrder?.status === 'PAID'));
  for (const result of concurrent.filter(result => result.errors)) {
    assert.match(result.errors[0].message, /changed/);
  }
  const retry = (await ok(checkout, indiaManager, charge)).checkoutOrder;
  assert.equal(retry.total, 36900);
  assert.equal(retry.payment.last4, '4242');

  const { cancelOrder } = await ok(cancel, indiaManager, { id: draft.id });
  assert.equal(cancelOrder.status, 'CANCELED');
  assert.ok(cancelOrder.payment.refundedAt);
  const repeated = (await ok(cancel, admin, { id: draft.id })).cancelOrder;
  assert.equal(repeated.payment.refundedAt, cancelOrder.payment.refundedAt);

  await denied('query { paymentMethods { id } }', indiaManager);
  await denied('query { checkoutPaymentMethods { id } }', indiaMember);
  const methods = (await ok('query { checkoutPaymentMethods { country } }', usManager)).checkoutPaymentMethods;
  assert.ok(methods.every(method => method.country === 'US'));

  const add = 'mutation ($input: PaymentMethodInput!) { addPaymentMethod(input: $input) { id last4 } }';
  const input = { country: 'IN', label: 'Test wallet', last4: '1234', active: true };
  await denied(add, indiaManager, { input });
  const { addPaymentMethod } = await ok(add, admin, { input });
  const update = 'mutation ($id: String!, $input: PaymentMethodInput!) { updatePaymentMethod(id: $id, input: $input) { id last4 active } }';
  const variables = { id: addPaymentMethod.id, input: { ...input, last4: '7777', active: false } };
  await denied(update, indiaManager, variables);
  assert.equal((await ok(update, admin, variables)).updatePaymentMethod.active, false);
});
