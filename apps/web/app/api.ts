import { ApolloClient, HttpLink, InMemoryCache, gql, type TypedDocumentNode } from '@apollo/client';

export type Country = 'IN' | 'US';
export type Viewer = { id: string; name: string; role: 'ADMIN' | 'MANAGER' | 'MEMBER'; country: Country | null };
export type MenuItem = { id: string; name: string; description: string; price: number };
export type Restaurant = {
  id: string; name: string; cuisine: string; city: string; country: Country;
  description: string; image: string; menu: MenuItem[];
};
export type ItemInput = { menuItemId: string; quantity: number };
export type PaymentMethod = { id: string; label: string; country: Country; last4: string; active: boolean };
export type Order = {
  id: string; status: 'DRAFT' | 'PAID' | 'CANCELED'; total: number; currency: string; createdAt: string;
  restaurant: Pick<Restaurant, 'id' | 'name' | 'country'>; creator: { id: string; name: string };
  items: (ItemInput & { name: string; unitPrice: number })[];
  payment: { label: string; last4: string; paidAt: string; refundedAt: string | null } | null;
};

export function clientFor(token?: () => string | undefined) {
  return new ApolloClient({
    cache: new InMemoryCache(),
    link: new HttpLink({
      uri: process.env.NEXT_PUBLIC_GRAPHQL_URL || 'http://localhost:4000/graphql',
      fetch: (uri, options) => {
        const headers = new Headers(options?.headers);
        const accessToken = token?.();
        if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
        return fetch(uri, { ...options, headers });
      },
    }),
  });
}

export const countryName = { IN: 'India', US: 'United States' } as const;

export function money(amount: number, currency: string) {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', { style: 'currency', currency }).format(amount / 100);
}

export function restaurantMoney(amount: number, country: Country) {
  return money(amount, country === 'IN' ? 'INR' : 'USD');
}

export const DEMO_SIGN_IN: TypedDocumentNode<{ demoSignIn: string }, { profileId: string }> = gql`
  mutation DemoSignIn($profileId: String!) { demoSignIn(profileId: $profileId) }
`;
export const ME: TypedDocumentNode<{ me: Viewer }> = gql`
  query Me { me { id name role country } }
`;
export const RESTAURANTS: TypedDocumentNode<{ restaurants: Restaurant[] }> = gql`
  query Restaurants { restaurants { id name cuisine city country description image menu { id name description price } } }
`;

const ORDER_FIELDS = gql`
  fragment OrderFields on OrderView {
    id status total currency createdAt
    restaurant { id name country }
    creator { id name }
    items { menuItemId name quantity unitPrice }
    payment { label last4 paidAt refundedAt }
  }
`;
export const ORDERS: TypedDocumentNode<{ orders: Order[] }> = gql`
  query Orders { orders { ...OrderFields } }
  ${ORDER_FIELDS}
`;
export const CREATE_ORDER: TypedDocumentNode<{ createOrder: Order }, { restaurantId: string; items: ItemInput[] }> = gql`
  mutation CreateOrder($restaurantId: String!, $items: [OrderLineInput!]!) {
    createOrder(restaurantId: $restaurantId, items: $items) { ...OrderFields }
  }
  ${ORDER_FIELDS}
`;
export const UPDATE_DRAFT: TypedDocumentNode<{ updateDraft: Order }, { id: string; items: ItemInput[] }> = gql`
  mutation UpdateDraft($id: String!, $items: [OrderLineInput!]!) {
    updateDraft(id: $id, items: $items) { ...OrderFields }
  }
  ${ORDER_FIELDS}
`;
export const CHECKOUT: TypedDocumentNode<{ checkoutOrder: Order }, { id: string; methodId: string }> = gql`
  mutation CheckoutOrder($id: String!, $methodId: String!) {
    checkoutOrder(id: $id, methodId: $methodId) { ...OrderFields }
  }
  ${ORDER_FIELDS}
`;
export const CANCEL: TypedDocumentNode<{ cancelOrder: Order }, { id: string }> = gql`
  mutation CancelOrder($id: String!) { cancelOrder(id: $id) { ...OrderFields } }
  ${ORDER_FIELDS}
`;

const METHOD_FIELDS = gql`fragment MethodFields on PaymentMethodView { id country label last4 active }`;
export const CHECKOUT_METHODS: TypedDocumentNode<{ checkoutPaymentMethods: PaymentMethod[] }> = gql`
  query CheckoutMethods { checkoutPaymentMethods { ...MethodFields } }
  ${METHOD_FIELDS}
`;
export const PAYMENT_METHODS: TypedDocumentNode<{ paymentMethods: PaymentMethod[] }> = gql`
  query PaymentMethods { paymentMethods { ...MethodFields } }
  ${METHOD_FIELDS}
`;
export const ADD_METHOD: TypedDocumentNode<{ addPaymentMethod: PaymentMethod }, { input: Omit<PaymentMethod, 'id'> }> = gql`
  mutation AddPaymentMethod($input: PaymentMethodInput!) { addPaymentMethod(input: $input) { ...MethodFields } }
  ${METHOD_FIELDS}
`;
export const UPDATE_METHOD: TypedDocumentNode<{ updatePaymentMethod: PaymentMethod }, { id: string; input: Omit<PaymentMethod, 'id'> }> = gql`
  mutation UpdatePaymentMethod($id: String!, $input: PaymentMethodInput!) {
    updatePaymentMethod(id: $id, input: $input) { ...MethodFields }
  }
  ${METHOD_FIELDS}
`;
