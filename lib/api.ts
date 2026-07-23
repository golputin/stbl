export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || "Stable Launchpad";
// Empty = same-origin (recommended on Vercel; next.config.js rewrites /api/* → backend).
// Override only if you call an external API directly from the browser.
export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");
export const CHAIN_ID = Number(process.env.NEXT_PUBLIC_CHAIN_ID || 988);

export const FACTORY_ABI = [
  "function createToken(string name, string symbol, uint256 initialBuyMinTokens) payable returns (address token, address curve)",
  "function allTokensLength() view returns (uint256)",
  "function tokenToCurve(address) view returns (address)",
  "function graduationTarget() view returns (uint256)",
  "function feeBps() view returns (uint256)",
  "function creationFee() view returns (uint256)",
  "event TokenLaunched(address indexed token, address indexed curve, address indexed creator, string name, string symbol, uint256 timestamp)",
] as const;

export const CURVE_ABI = [
  "function token() view returns (address)",
  "function creator() view returns (address)",
  "function realTokenReserves() view returns (uint256)",
  "function realQuoteReserves() view returns (uint256)",
  "function graduationTarget() view returns (uint256)",
  "function graduated() view returns (bool)",
  "function pair() view returns (address)",
  "function progressBps() view returns (uint256)",
  "function getBuyPrice(uint256 quoteIn) view returns (uint256 tokensOut, uint256 fee)",
  "function getSellPrice(uint256 tokensIn) view returns (uint256 quoteOut, uint256 fee)",
  "function buy(uint256 minTokensOut, address to) payable",
  "function sell(uint256 tokensIn, uint256 minQuoteOut, address to)",
] as const;

export const ERC20_ABI = [
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function balanceOf(address) view returns (uint256)",
] as const;

export type ApiToken = {
  address: string;
  curve: string;
  creator: string;
  name: string;
  symbol: string;
  createdAt: number;
  graduated: boolean;
  pair: string | null;
  realQuoteFmt: string;
  realTokenFmt?: string;
  availableForPurchaseFmt?: string;
  progressBps: number;
  progressPct: number;
  graduationTargetFmt: string;
  lastPriceFmt: string;
  lastTradeAt?: number | null;
  lastBuyAt?: number | null;
  lastTradeSide?: string | null;
  lastTradeQuoteFmt?: string | null;
  /** DYOR-style human summary of remaining tokens + reserves / 20k target */
  curveSummary?: string;
  links?: {
    explorerToken?: string;
    explorerCurve?: string;
    explorerPair?: string | null;
  };
};

export type ApiActivity = {
  id: number;
  kind: "buy" | "sell" | "launch" | "graduate" | string;
  side?: string;
  token?: string | null;
  curve?: string | null;
  symbol?: string | null;
  name?: string | null;
  trader?: string | null;
  quoteAmountFmt: string;
  tokenAmountFmt: string;
  feeFmt?: string;
  priceFmt?: string;
  venue?: string;
  txHash?: string | null;
  blockNumber?: number | null;
  ts: number;
  explorerTx?: string | null;
  explorerToken?: string | null;
};

export type ApiMarket = {
  tokens: number;
  graduated: number;
  launches24h: number;
  trades24h: number;
  buy24h: number;
  sell24h: number;
  volume24h: number;
  volume24hFmt: string;
  graduationTarget: string;
  quoteSymbol: string;
  updatedAt: number;
};

export type ApiConfig = {
  chainId: number;
  rpcUrl: string;
  explorer: string;
  factory: string | null;
  dyorRouter: string;
  weth: string;
  nativeSymbol: string;
  factoryMeta?: {
    graduationTargetFmt?: string;
    feeBps?: number;
    creationFeeFmt?: string;
    virtualQuoteReservesFmt?: string;
    virtualTokenReservesFmt?: string;
    tokenTotalSupplyFmt?: string;
  };
};

/** Display label for Stable quote (UI copy). On-chain native is gUSDT family. */
export function quoteLabel(cfg?: ApiConfig | null) {
  return cfg?.nativeSymbol || "USDT0";
}

export function fmtNum(n: string | number | undefined, digits = 2) {
  const v = Number(n || 0);
  if (!Number.isFinite(v)) return "0";
  return v.toLocaleString(undefined, { maximumFractionDigits: digits });
}

export function activityLabel(kind: string) {
  switch (kind) {
    case "buy":
      return "BUY";
    case "sell":
      return "SELL";
    case "launch":
      return "LAUNCH";
    case "graduate":
      return "GRAD";
    default:
      return kind.toUpperCase();
  }
}

export async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { next: { revalidate: 0 }, cache: "no-store" });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `API ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export function shortAddr(a?: string | null, n = 4) {
  if (!a) return "—";
  return `${a.slice(0, 2 + n)}…${a.slice(-n)}`;
}

export function timeAgo(ts: number) {
  const s = Math.max(0, Math.floor(Date.now() / 1000) - ts);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

export function avatarGradient(symbol: string) {
  let h = 0;
  for (let i = 0; i < symbol.length; i++) h = (h * 31 + symbol.charCodeAt(i)) >>> 0;
  const a = h % 360;
  const b = (h * 7) % 360;
  return `linear-gradient(135deg, hsl(${a} 90% 55%), hsl(${b} 85% 45%))`;
}
