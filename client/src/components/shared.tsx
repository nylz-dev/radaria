import { Badge } from "@/components/ui/badge";
import type { LLMProvider, Sentiment } from "@shared/schema";

// ── RadarIA Logo SVG ─────────────────────────────────────

export function RadarIALogo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      className={className}
      aria-label="RadarIA logo"
    >
      {/* Radar concentric arcs */}
      <circle cx="20" cy="20" r="18" stroke="currentColor" strokeWidth="1.5" opacity="0.2" />
      <circle cx="20" cy="20" r="13" stroke="currentColor" strokeWidth="1.5" opacity="0.35" />
      <circle cx="20" cy="20" r="8" stroke="currentColor" strokeWidth="1.5" opacity="0.55" />
      {/* Center dot — signal origin */}
      <circle cx="20" cy="20" r="3" fill="currentColor" />
      {/* Radar sweep line */}
      <line x1="20" y1="20" x2="33" y2="8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
      {/* Signal pulse dots */}
      <circle cx="28" cy="12" r="1.5" fill="currentColor" opacity="0.9" />
      <circle cx="12" cy="15" r="1.5" fill="currentColor" opacity="0.5" />
      <circle cx="26" cy="28" r="1.5" fill="currentColor" opacity="0.65" />
    </svg>
  );
}

export function RadarIAWordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-semibold tracking-tight ${className}`}>
      Radar<span className="text-primary">IA</span>
    </span>
  );
}

// ── LLM Provider Badge ───────────────────────────────────

const LLM_CONFIG: Record<LLMProvider, { label: string; color: string; bgClass: string }> = {
  openai: { label: "OpenAI", color: "bg-emerald-500", bgClass: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" },
  gemini: { label: "Gemini", color: "bg-blue-500", bgClass: "bg-blue-500/10 text-blue-700 dark:text-blue-400" },
  perplexity: { label: "Perplexity", color: "bg-teal-500", bgClass: "bg-teal-500/10 text-teal-700 dark:text-teal-400" },
  anthropic: { label: "Anthropic", color: "bg-orange-500", bgClass: "bg-orange-500/10 text-orange-700 dark:text-orange-400" },
};

export function LLMBadge({ provider, showDot = true }: { provider: LLMProvider; showDot?: boolean }) {
  const cfg = LLM_CONFIG[provider] || { label: provider, color: "bg-gray-500", bgClass: "bg-gray-500/10 text-gray-700" };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium ${cfg.bgClass}`}>
      {showDot && <span className={`h-2 w-2 rounded-full ${cfg.color}`} />}
      {cfg.label}
    </span>
  );
}

export function LLMIcon({ provider, size = 20 }: { provider: LLMProvider; size?: number }) {
  const cfg = LLM_CONFIG[provider];
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full text-white text-[10px] font-bold ${cfg?.color || "bg-gray-500"}`}
      style={{ width: size, height: size }}
    >
      {provider[0].toUpperCase()}
    </span>
  );
}

export function getLLMLabel(provider: LLMProvider) {
  return LLM_CONFIG[provider]?.label || provider;
}

// ── Sentiment Badge ──────────────────────────────────────

const SENTIMENT_CONFIG: Record<Sentiment, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  positive: { label: "Positif", variant: "default" },
  neutral: { label: "Neutre", variant: "secondary" },
  negative: { label: "Négatif", variant: "destructive" },
  absent: { label: "Absent", variant: "outline" },
};

export function SentimentBadge({ sentiment }: { sentiment: Sentiment }) {
  const cfg = SENTIMENT_CONFIG[sentiment] || { label: sentiment, variant: "outline" as const };

  let className = "";
  if (sentiment === "positive") {
    className = "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20";
  } else if (sentiment === "negative") {
    className = "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20";
  } else if (sentiment === "neutral") {
    className = "bg-gray-500/10 text-gray-600 dark:text-gray-400 border-gray-500/20";
  } else {
    className = "bg-muted text-muted-foreground border-muted";
  }

  return (
    <Badge variant="outline" className={className}>
      {cfg.label}
    </Badge>
  );
}

// ── Score Ring ────────────────────────────────────────────

export function ScoreRing({
  score,
  size = 80,
  strokeWidth = 6,
  className = "",
}: {
  score: number;
  size?: number;
  strokeWidth?: number;
  className?: string;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(score, 100) / 100) * circumference;

  return (
    <div className={`relative inline-flex items-center justify-center ${className}`} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="hsl(var(--muted))"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="hsl(var(--primary))"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <span className="absolute text-lg font-bold">{score}%</span>
    </div>
  );
}

// ── Position Badge ───────────────────────────────────────

export function PositionBadge({ position }: { position: number | null }) {
  if (position === null || position === undefined) return <span className="text-muted-foreground text-xs">—</span>;
  return (
    <Badge variant="outline" className="font-mono text-xs">
      #{position}
    </Badge>
  );
}
