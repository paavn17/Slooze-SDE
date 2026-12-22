'use client';

import { ApolloProvider, useQuery } from '@apollo/client/react';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ArrowRight } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { clientFor, DEMO_SIGN_IN, ME } from './api';
import { Kitchen } from './kitchen';
import { Brand, DemoAccounts } from './identity-ui';

const localDemo = process.env.NEXT_PUBLIC_AUTH_MODE === 'demo';
const sessionKey = 'slooze-local-session';
function hostedAuth(): SupabaseClient | undefined {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (url && key && !localDemo) return createClient(url, key);
}

export function KitchenSession() {
  const [token, setToken] = useState<string>();
  const [identity, setIdentity] = useState('');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [supabase] = useState(hostedAuth);
  const client = useMemo(() => clientFor(() => token), [token]);

  async function pickProfile(id: string) {
    setBusy(true);
    setError('');
    try {
      const loginClient = clientFor();
      let accessToken: string | undefined;
      try {
        const result = await loginClient.mutate({ mutation: DEMO_SIGN_IN, variables: { profileId: id } });
        accessToken = result.data?.demoSignIn;
      } finally {
        loginClient.stop();
      }
      if (!accessToken) throw new Error('This demo account is unavailable.');
      sessionStorage.setItem(sessionKey, JSON.stringify({ id, token: accessToken }));
      setIdentity(id);
      setToken(accessToken);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign-in failed. Try again.');
    } finally {
      setBusy(false);
      setReady(true);
    }
  }

  useEffect(() => {
    if (localDemo) {
      const cached = sessionStorage.getItem(sessionKey);
      if (cached === null) {
        void pickProfile('marvel');
        return;
      }
      try {
        const saved = JSON.parse(cached) as { id: string; token: string } | null;
        if (saved) {
          setIdentity(saved.id);
          setToken(saved.token);
        }
      } catch {
        sessionStorage.removeItem(sessionKey);
      }
      setReady(true);
      return;
    }
    if (!supabase) {
      setError('Connect this frontend to Supabase Auth to sign in.');
      setReady(true);
      return;
    }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setIdentity(session?.user.id ?? '');
      setToken(session?.access_token);
      setReady(true);
    });
    return () => subscription.unsubscribe();
  }, [supabase]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: String(form.get('email')), password: String(form.get('password')),
      });
      if (error) setError(error.message);
    } catch {
      setError('Sign-in failed. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    if (localDemo) sessionStorage.setItem(sessionKey, 'null');
    if (supabase) await supabase.auth.signOut();
    setIdentity('');
    setToken(undefined);
    setError('');
  }

  if (!ready) return <main className="login"><Brand /><p role="status">Opening the kitchen…</p></main>;
  if (!token) return <main className="login"><Brand /><section className="login-panel">
    <h1>Welcome to the kitchen.</h1>
    <p>{localDemo ? 'Choose an account to try a different set of permissions.' : 'Sign in with your team account.'}</p>
    {error && <p className="notice error" role="alert">{error}</p>}
    {localDemo ? <DemoAccounts onSelect={pickProfile} disabled={busy} /> : <form className="stack" onSubmit={signIn}>
      <label>Email<input type="email" name="email" autoComplete="username" required /></label>
      <label>Password<input type="password" name="password" autoComplete="current-password" required /></label>
      <button className="primary" disabled={busy}>Sign in <ArrowRight size={17} /></button>
    </form>}
  </section></main>;

  return <ApolloProvider client={client} key={identity}>
    <Authenticated demo={localDemo} busy={busy} error={error} onSelect={pickProfile} onSignOut={signOut} />
  </ApolloProvider>;
}

function Authenticated({ demo, busy, error, onSelect, onSignOut }: {
  demo: boolean; busy: boolean; error: string; onSelect: (id: string) => Promise<void>; onSignOut: () => void;
}) {
  const result = useQuery(ME);
  if (result.error) return <main className="login"><Brand /><p className="notice error" role="alert">{result.error.message}</p>
    <button className="secondary" onClick={onSignOut}>Back to sign-in</button></main>;
  if (!result.data?.me) return <main className="login"><Brand /><p role="status">Opening the kitchen…</p></main>;
  return <Kitchen viewer={result.data.me} demo={demo} busy={busy} sessionError={error} onSelect={onSelect} onSignOut={onSignOut} />;
}
