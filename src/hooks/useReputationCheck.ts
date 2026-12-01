import { useCallback, useState } from 'react';
import type { ReputationResult, ApiStatus, ApiError } from '@/types/api';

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

interface DomainRecord {
  domain: string;
  category: 'bad' | 'annoying';
  sources?: string[];
  first_seen?: string | null;
  last_seen?: string | null;
}

let ipCache: Promise<{ records: Attacker[]; byIp: Map<string, Attacker> }> | null = null;
const shardCache = new Map<string, Promise<DomainRecord[] | null>>();

const isIPv4 = (v: string) => /^(?:\d{1,3}\.){3}\d{1,3}$/.test(v) && v.split('.').every((x) => Number(x) <= 255);
const isDomain = (v: string) => /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(v) && !isIPv4(v);
const ipNum = (ip: string) => ip.split('.').reduce((n, x) => (n * 256) + Number(x), 0);

function loadIps() {
  if (!ipCache) {
    ipCache = fetch('/data/attackers.json', { headers: { Accept: 'application/json' } })
      .then((r) => { if (!r.ok) throw new Error(`Data request failed (${r.status})`); return r.json(); })
      .then((d: { attackers?: Attacker[] }) => ({ records: d.attackers ?? [], byIp: new Map((d.attackers ?? []).map((a) => [a.ip, a])) }))
      .catch((e) => { ipCache = null; throw e; });
  }
  return ipCache;
}

async function loadShard(category: 'bad' | 'annoying', shard: string): Promise<DomainRecord[] | null> {
  const key = `${category}:${shard}`;
  let pending = shardCache.get(key);
  if (!pending) {
    pending = fetch(`/data/${category}/domains/${shard}.json`, { headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : r.status === 404 ? null : { domains: [] }))
      .then((d: { domains?: DomainRecord[] } | null) => (d ? d.domains ?? [] : null))
      .catch(() => null);
    shardCache.set(key, pending);
  }
  return pending;
}

function binaryIp(records: Attacker[], target: string) {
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

function binaryDomain(rows: DomainRecord[], target: string) {
  let lo = 0, hi = rows.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const v = rows[mid].domain;
    if (v === target) return rows[mid];
    if (v < target) lo = mid + 1; else hi = mid - 1;
  }
  return null;
}

function ipResult(query: string, a: Attacker | null): ReputationResult {
  if (!a) return { query, bad: false, neutral: true, score: 0, categories: [], checked_at: new Date().toISOString(),
    details: { type: 'ip', confidence: 'none', match_type: null, sources: 'none' } };
  const geo = [a.geo?.city, a.geo?.region, a.geo?.country].filter(Boolean).join(', ') || null;
  return { query, bad: true, score: Math.min(99, 50 + Math.round(Math.log2((a.events ?? 1) + 1) * 6)),
    categories: ['regular block'], checked_at: new Date().toISOString(),
    details: { type: 'ip', confidence: 'high', match_type: 'regular block', geo,
      honeypots: (a.honeypots ?? []).join(', ') || null,
      asn: a.asn?.number ? `AS${a.asn.number}${a.asn.org ? ' ' + a.asn.org : ''}` : null,
      events: a.events ?? 0, ports: (a.ports ?? []).join(', ') || null,
      first_seen: a.first_seen ?? null, last_seen: a.last_seen ?? null,
      signatures: (a.signatures ?? []).slice(0, 3).join('; ') || null } };
}

function domainResult(query: string, d: DomainRecord | null): ReputationResult {
  if (!d) return { query, bad: false, neutral: true, score: 0, categories: [], checked_at: new Date().toISOString(),
    details: { type: 'domain', confidence: 'none', match_type: null, sources: 'none' } };
  const sources = d.sources ?? [];
  return { query, bad: true, score: d.category === 'bad' ? 90 : 55, categories: [d.category],
    checked_at: new Date().toISOString(),
    details: { type: 'domain', confidence: d.category === 'bad' ? 'high' : 'low', match_type: d.category,
      sources: sources.length,
      source_list: sources.slice(0, 5).join(', ') || null,
      first_seen: d.first_seen ?? null, last_seen: d.last_seen ?? null } };
}

export function useReputationCheck() {
  const [status, setStatus] = useState<ApiStatus>('idle');
  const [result, setResult] = useState<ReputationResult | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  const check = useCallback(async (query: string) => {
    setStatus('loading'); setError(null); setResult(null);
    const target = query.trim().toLowerCase();
    try {
      if (isIPv4(target)) {
        const { records, byIp } = await loadIps();
        const found = byIp.get(target) ?? binaryIp([...records].sort((a, b) => ipNum(a.ip) - ipNum(b.ip)), target);
        setResult(ipResult(target, found));
        setStatus('success');
        return;
      }
      if (isDomain(target)) {
        const shard = /^[a-z0-9]$/.test(target[0]) ? target[0] : '_';
        let available = false;
        for (const category of ['bad', 'annoying'] as const) {
          const rows = await loadShard(category, shard);
          if (rows !== null) available = true;
          const hit = rows ? binaryDomain(rows, target) : null;
          if (hit) { setResult(domainResult(target, hit)); setStatus('success'); return; }
        }
        if (!available) {
          setError({ message: 'The domain blocklist feed has not been published yet.' });
          setStatus('error');
          return;
        }
        setResult(domainResult(target, null));
        setStatus('success');
        return;
      }
      setError({ message: 'Enter a valid IPv4 address or domain name.' });
      setStatus('error');
    } catch (e) {
      setError({ message: e instanceof Error ? e.message : 'Could not load the public dataset.' });
      setStatus('error');
    }
  }, []);

  return { check, status, result, error };
}
