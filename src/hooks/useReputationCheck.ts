import { useCallback, useState } from 'react';
import type { ReputationResult, ApiStatus, ApiError } from '@/types/api';

const DATA_URL = '/data/attackers.json';

interface Attacker {
  ip: string;
  first_seen?: string | null;
  last_seen?: string | null;
  events: number;
  honeypots?: string[];
  ports?: number[];
  event_ids?: string[];
  signatures?: string[];
  user_agents?: string[];
  geo?: { country_code?: string | null; country?: string | null; region?: string | null; city?: string | null; latitude?: number | null; longitude?: number | null };
  asn?: { number?: number | null; org?: string | null };
}

let cache: Promise<{ records: Attacker[]; byIp: Map<string, Attacker> }> | null = null;

function loadData() {
  if (!cache) {
    cache = fetch(DATA_URL, { headers: { Accept: 'application/json' } })
      .then((r) => {
        if (!r.ok) throw new Error(`Data request failed (${r.status})`);
        return r.json();
      })
      .then((d: { attackers?: Attacker[] }) => ({
        records: d.attackers ?? [],
        byIp: new Map((d.attackers ?? []).map((a) => [a.ip, a])),
      }))
      .catch((e) => {
        cache = null;
        throw e;
      });
  }
  return cache;
}

const isIPv4 = (v: string) => /^(?:\d{1,3}\.){3}\d{1,3}$/.test(v) && v.split('.').every((x) => Number(x) <= 255);
const ipNum = (ip: string) => ip.split('.').reduce((n, x) => (n * 256) + Number(x), 0);

function binarySearch(records: Attacker[], target: string) {
  const t = ipNum(target);
  let lo = 0, hi = records.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const v = ipNum(records[mid].ip);
    if (v === t) return records[mid];
    if (v < t) lo = mid + 1; else hi = mid - 1;
  }
  return null;
}

function toResult(query: string, a: Attacker | null): ReputationResult {
  if (!a) {
    return {
      query, bad: false, score: 0, categories: [], checked_at: new Date().toISOString(),
      details: { type: 'ip', confidence: 'none', match_type: null, sources: 'none' },
    };
  }
  const geo = [a.geo?.city, a.geo?.region, a.geo?.country].filter(Boolean).join(', ') || null;
  return {
    query, bad: true,
    score: Math.min(99, 50 + Math.round(Math.log2((a.events ?? 1) + 1) * 6)),
    categories: a.honeypots ?? [],
    checked_at: new Date().toISOString(),
    details: {
      type: 'ip',
      confidence: 'high',
      match_type: 'honeypot blocklist',
      geo,
      asn: a.asn?.number ? `AS${a.asn.number}${a.asn.org ? ' ' + a.asn.org : ''}` : null,
      events: a.events ?? 0,
      ports: (a.ports ?? []).join(', ') || null,
      first_seen: a.first_seen ?? null,
      last_seen: a.last_seen ?? null,
      signatures: (a.signatures ?? []).slice(0, 3).join('; ') || null,
    },
  };
}

export function useReputationCheck() {
  const [status, setStatus] = useState<ApiStatus>('idle');
  const [result, setResult] = useState<ReputationResult | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  const check = useCallback(async (query: string) => {
    setStatus('loading'); setError(null); setResult(null);
    const target = query.trim();
    if (!isIPv4(target)) {
      setError({ message: 'Enter a valid IPv4 address. Domain lookup is not part of this dataset.' });
      setStatus('error');
      return;
    }
    try {
      const { records, byIp } = await loadData();
      const direct = byIp.get(target) ?? null;
      const found = direct ?? binarySearch([...records].sort((a, b) => ipNum(a.ip) - ipNum(b.ip)), target);
      setResult(toResult(target, found));
      setStatus('success');
    } catch (e) {
      setError({ message: e instanceof Error ? e.message : 'Could not load the public dataset.' });
      setStatus('error');
    }
  }, []);

  return { check, status, result, error };
}
