"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ethers } from "ethers";
import {
  API_URL,
  APP_NAME,
  ApiActivity,
  ApiConfig,
  ApiMarket,
  ApiToken,
  CHAIN_ID,
  FACTORY_ABI,
  activityLabel,
  apiGet,
  avatarGradient,
  fmtNum,
  quoteLabel,
  shortAddr,
  timeAgo,
} from "@/lib/api";

declare global {
  interface Window {
    ethereum?: any;
  }
}

type ViewMode = "all" | "live" | "graduated" | "newest" | "last_buy";

export default function HomePage() {
  const [cfg, setCfg] = useState<ApiConfig | null>(null);
  const [tokens, setTokens] = useState<ApiToken[]>([]);
  const [stats, setStats] = useState<{ tokens: number; graduated: number; launched24h: number } | null>(null);
  const [activity, setActivity] = useState<ApiActivity[]>([]);
  const [market, setMarket] = useState<ApiMarket | null>(null);
  const [q, setQ] = useState("");
  const [view, setView] = useState<ViewMode>("all");
  const [account, setAccount] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [initBuy, setInitBuy] = useState("0");
  const [apiDown, setApiDown] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      // Keep list coordinated with live activity:
      // newest / last_buy come from API sort; all/live/graduated filter client-side after newest base.
      const sortParam =
        view === "last_buy" ? "last_buy" : view === "newest" ? "newest" : "newest";
      const [c, t, s, a, m] = await Promise.all([
        apiGet<ApiConfig>("/api/config"),
        apiGet<{ items: ApiToken[] }>(`/api/tokens?limit=60&sort=${sortParam}`),
        apiGet<{ tokens: number; graduated: number; launched24h: number }>("/api/stats"),
        apiGet<{ items: ApiActivity[] }>("/api/activity?limit=40"),
        apiGet<ApiMarket>("/api/market"),
      ]);
      setCfg(c);
      setTokens(t.items || []);
      setStats(s);
      setActivity(a.items || []);
      setMarket(m);
      setApiDown(false);
    } catch (e: any) {
      setApiDown(true);
      setErr(e.message || String(e));
    }
  }, [view]);

  useEffect(() => {
    load();
    const id = setInterval(load, 8000);
    return () => clearInterval(id);
  }, [load]);

  // When live activity updates, re-order last_buy view immediately for snappy coordination
  const lastBuyRank = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of activity) {
      if ((a.kind || "").toLowerCase() !== "buy" || !a.token) continue;
      const key = a.token.toLowerCase();
      const prev = map.get(key) || 0;
      if (a.ts > prev) map.set(key, a.ts);
    }
    return map;
  }, [activity]);

  const filtered = useMemo(() => {
    let list = tokens.filter((t) => {
      if (view === "live" && t.graduated) return false;
      if (view === "graduated" && !t.graduated) return false;
      if (!q.trim()) return true;
      const s = q.trim().toLowerCase();
      return (
        t.name.toLowerCase().includes(s) ||
        t.symbol.toLowerCase().includes(s) ||
        t.address.includes(s) ||
        t.curve.includes(s)
      );
    });

    if (view === "newest") {
      list = [...list].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    } else if (view === "last_buy") {
      list = [...list].sort((a, b) => {
        const ab =
          lastBuyRank.get(a.address.toLowerCase()) ||
          a.lastBuyAt ||
          0;
        const bb =
          lastBuyRank.get(b.address.toLowerCase()) ||
          b.lastBuyAt ||
          0;
        if (bb !== ab) return bb - ab;
        return (b.createdAt || 0) - (a.createdAt || 0);
      });
    }
    return list;
  }, [tokens, view, q, lastBuyRank]);

  const qsym = quoteLabel(cfg);
  const gradTarget = cfg?.factoryMeta?.graduationTargetFmt || "20000";

  async function ensureChain(provider: ethers.BrowserProvider) {
    const net = await provider.getNetwork();
    const want = cfg?.chainId || CHAIN_ID;
    if (Number(net.chainId) === Number(want)) return;
    const hex = "0x" + Number(want).toString(16);
    try {
      await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: hex }] });
    } catch (e: any) {
      if (e.code === 4902) {
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId: hex,
              chainName: "Stable Mainnet",
              nativeCurrency: { name: "gUSDT", symbol: "gUSDT", decimals: 18 },
              rpcUrls: [cfg?.rpcUrl || "https://rpc.stable.xyz"],
              blockExplorerUrls: [cfg?.explorer || "https://stablescan.xyz"],
            },
          ],
        });
      } else {
        throw e;
      }
    }
  }

  async function connect() {
    setErr(null);
    try {
      if (!window.ethereum) throw new Error("Wallet not found. Install MetaMask / Rabby.");
      const provider = new ethers.BrowserProvider(window.ethereum);
      await provider.send("eth_requestAccounts", []);
      await ensureChain(provider);
      const signer = await provider.getSigner();
      setAccount(await signer.getAddress());
    } catch (e: any) {
      setErr(e.shortMessage || e.message || String(e));
    }
  }

  async function launch() {
    setErr(null);
    setMsg(null);
    if (!cfg?.factory) {
      setErr("Factory is not set on the API (FACTORY_ADDRESS). Deploy the contract first.");
      return;
    }
    if (!name.trim() || !symbol.trim()) {
      setErr("Name and symbol are required.");
      return;
    }
    setBusy(true);
    try {
      if (!window.ethereum) throw new Error("Wallet not found");
      const provider = new ethers.BrowserProvider(window.ethereum);
      await provider.send("eth_requestAccounts", []);
      await ensureChain(provider);
      const signer = await provider.getSigner();
      const acc = await signer.getAddress();
      setAccount(acc);
      const factory = new ethers.Contract(cfg.factory, FACTORY_ABI, signer);
      const value = ethers.parseEther(String(initBuy || "0"));
      const tx = await factory.createToken(name.trim(), symbol.trim().toUpperCase(), 0, { value });
      setMsg(`Tx submitted: ${tx.hash}\nWaiting confirmation…`);
      const rc = await tx.wait();
      let token = "";
      let curve = "";
      for (const log of rc.logs) {
        try {
          const parsed = factory.interface.parseLog(log);
          if (parsed?.name === "TokenLaunched") {
            token = parsed.args.token;
            curve = parsed.args.curve;
          }
        } catch {
          /* skip */
        }
      }
      setMsg(`Launched!\nToken: ${token}\nCurve: ${curve}\nTx: ${tx.hash}`);
      setName("");
      setSymbol("");
      setInitBuy("0");
      // nudge API indexer
      try {
        await fetch(`/api/admin/sync`, { method: "POST" });
      } catch {
        /* optional */
      }
      await load();
    } catch (e: any) {
      setErr(e.shortMessage || e.message || String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="shell">
      <nav className="nav">
        <Link href="/" className="brand">
          <div className="brand-mark">◎</div>
          <div>
            <h1>{APP_NAME}</h1>
            <p>
              <span className="pulse" />
              Stable · {cfg?.chainId || CHAIN_ID} · gUSDT
            </p>
          </div>
        </Link>
        <div className="nav-actions">
          <a className="btn ghost sm" href="/api/health" target="_blank" rel="noreferrer">
            API
          </a>
          <button className="btn primary" onClick={connect}>
            {account ? shortAddr(account) : "Connect Wallet"}
          </button>
        </div>
      </nav>

      {apiDown && (
        <div className="notice">
          API is unreachable. The app calls <code>/api/*</code> on this site (proxied to the backend).
          Check that the API server is running and <code>API_BACKEND_URL</code> is correct.
        </div>
      )}

      <section className="hero">
        <div className="panel hero-copy">
          <h2>
            Launch memecoins on <span>Stable</span>
          </h2>
          <p>
            DYOR-style trenches: buy on the bonding curve, then auto-graduate to DYOR V2 when the curve
            hits <b>20,000 {qsym}</b> raised. LP is locked forever.
          </p>
          <div className="stats">
            <div className="stat">
              <div className="k">Tokens</div>
              <div className="v">{stats?.tokens ?? "—"}</div>
            </div>
            <div className="stat">
              <div className="k">Graduated</div>
              <div className="v">{stats?.graduated ?? "—"}</div>
            </div>
            <div className="stat">
              <div className="k">24h launches</div>
              <div className="v">{stats?.launched24h ?? "—"}</div>
            </div>
          </div>
          <div style={{ marginTop: 14, color: "var(--muted)", fontSize: ".82rem" }}>
            Factory: <code className="mono">{cfg?.factory ? shortAddr(cfg.factory, 6) : "not set"}</code>
            {" · "}
            Target: <b>{fmtNum(gradTarget, 0)} {qsym}</b>
            {" · "}
            Fee: <b>{cfg?.factoryMeta?.feeBps != null ? cfg.factoryMeta.feeBps / 100 : 1}%</b>
          </div>
        </div>

        <div className="panel form">
          <h3 style={{ margin: "0 0 12px" }}>Create token</h3>
          <label>
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Stapy" />
          </label>
          <label>
            Symbol
            <input value={symbol} onChange={(e) => setSymbol(e.target.value)} placeholder="STAPY" />
          </label>
          <label>
            Initial buy ({qsym})
            <input
              type="number"
              min="0"
              step="0.01"
              value={initBuy}
              onChange={(e) => setInitBuy(e.target.value)}
            />
          </label>
          <button className="btn primary" style={{ width: "100%" }} disabled={busy} onClick={launch}>
            {busy ? "Launching…" : "Launch on Stable"}
          </button>
          {msg && <div className="ok">{msg}</div>}
          {err && <div className="err">{err}</div>}
        </div>
      </section>

      <div className="toolbar">
        <input
          className="search"
          placeholder="Search name / symbol / CA"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <div className="chips">
          {(
            [
              ["all", "All"],
              ["newest", "Newest"],
              ["last_buy", "Last buy"],
              ["live", "On curve"],
              ["graduated", "Graduated"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              className={`chip ${view === k ? "active" : ""}`}
              onClick={() => setView(k)}
            >
              {label}
            </button>
          ))}
          <button className="chip" onClick={load}>
            Refresh
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="empty">No tokens yet. Launch the first one, or check the API connection.</div>
      ) : (
        <div className="grid">
          {filtered.map((t) => (
            <Link key={t.address} href={`/token/${t.address}`} className="token-card">
              <div className="token-top">
                <div className="avatar" style={{ background: avatarGradient(t.symbol) }}>
                  {t.symbol.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <h3>{t.name}</h3>
                  <div className="sym">${t.symbol}</div>
                </div>
                <span className={`badge ${t.graduated ? "grad" : "live"}`}>
                  {t.graduated ? "GRAD" : "LIVE"}
                </span>
              </div>
              <div className="meta-row">
                <span>
                  Raised <b>{fmtNum(t.realQuoteFmt, 2)}</b> / {fmtNum(t.graduationTargetFmt || gradTarget, 0)} {qsym}
                </span>
                <span>
                  {view === "last_buy"
                    ? t.lastBuyAt || lastBuyRank.get(t.address.toLowerCase())
                      ? `buy ${timeAgo(t.lastBuyAt || lastBuyRank.get(t.address.toLowerCase()) || 0)}`
                      : "no buys"
                    : timeAgo(t.createdAt)}
                </span>
              </div>
              <div className="bar" title={`${t.progressPct}%`}>
                <i style={{ width: `${Math.min(100, t.progressPct || 0)}%` }} />
              </div>
              <div className="meta-row" style={{ marginTop: 10, marginBottom: 0 }}>
                <span>
                  {t.graduated
                    ? "Graduated → DYOR"
                    : t.lastTradeSide
                      ? `Last ${t.lastTradeSide} ${fmtNum(t.lastTradeQuoteFmt || 0, 2)} ${qsym}`
                      : `${fmtNum(t.availableForPurchaseFmt || t.realTokenFmt || 0, 0)} left on curve`}
                </span>
                <span className="mono">{shortAddr(t.address)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Compact live activity — corner dock, does not steal layout width */}
      <div className={`live-dock ${activityOpen ? "open" : ""}`}>
        {!activityOpen ? (
          <button className="live-fab" onClick={() => setActivityOpen(true)} title="Open live activity">
            <span className="pulse" />
            Live
            <span className="live-fab-count">{activity.length || market?.trades24h || 0}</span>
          </button>
        ) : (
          <div className="live-pop panel">
            <div className="activity-head">
              <h3>
                <span className="pulse" />
                Live activity
              </h3>
              <button className="btn sm ghost" onClick={() => setActivityOpen(false)} aria-label="Close">
                ✕
              </button>
            </div>
            <div className="live-mini-stats">
              <span>
                Vol <b>{fmtNum(market?.volume24hFmt || market?.volume24h || 0, 1)}</b>
              </span>
              <span>
                Tx <b>{market?.trades24h ?? "—"}</b>
              </span>
              <span>
                B/S <b>{market?.buy24h ?? 0}/{market?.sell24h ?? 0}</b>
              </span>
            </div>
            {activity.length === 0 ? (
              <div className="empty" style={{ padding: 12, fontSize: ".8rem" }}>
                No activity yet.
              </div>
            ) : (
              <div className="activity-list compact">
                {activity.slice(0, 12).map((a) => {
                  const kind = (a.kind || "").toLowerCase();
                  const href = a.token ? `/token/${a.token}` : "#";
                  const title =
                    kind === "launch"
                      ? `$${a.symbol} launch`
                      : kind === "graduate"
                        ? `$${a.symbol} grad`
                        : `$${a.symbol}`;
                  const amt =
                    kind === "buy" || kind === "sell" || kind === "graduate"
                      ? `${kind === "sell" ? "−" : "+"}${fmtNum(a.quoteAmountFmt, 2)}`
                      : "new";
                  return (
                    <Link key={`${a.id}-${a.ts}`} href={href} className="activity-row compact">
                      <span className={`kind ${kind}`}>{activityLabel(kind)}</span>
                      <div className="main">
                        <div className="title">{title}</div>
                        <div className="sub">{timeAgo(a.ts)}</div>
                      </div>
                      <div className="right">
                        <div className={`amt ${kind === "sell" ? "sell" : kind === "buy" ? "buy" : ""}`}>{amt}</div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      <footer className="footer">
        <span>API: /api (proxied)</span>
        <span>Graduate @ 20,000 {qsym} → DYOR V2 · LP locked</span>
      </footer>
    </div>
  );
}
