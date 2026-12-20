import type { CompanionAnimationState, CompanionExpression, CompanionOutfitId } from "@/types";

/** Color scheme + a small chest accent per outfit, so the five outfit ids
 * (previously only `christmas-sweater` differed from everything else) each
 * read as genuinely distinct. */
const OUTFIT_STYLES: Record<
  CompanionOutfitId,
  { base: string; deep: string; trim: string; accent: "snowflake" | "diya" | "bat" | "flower" | null }
> = {
  default: { base: "#4a3f63", deep: "#352b4d", trim: "#e3c08a", accent: null },
  "christmas-sweater": { base: "#7a2b32", deep: "#5c1f26", trim: "#d7ad65", accent: "snowflake" },
  "diwali-kurta": { base: "#c17a2e", deep: "#8f5518", trim: "#f0c75e", accent: "diya" },
  "halloween-cloak": { base: "#2e1f3d", deep: "#1c1227", trim: "#e8812e", accent: "bat" },
  "spring-cardigan": { base: "#7fa86a", deep: "#5c7f4a", trim: "#f2b6c6", accent: "flower" },
};

function OutfitAccent({ kind, trim }: { kind: "snowflake" | "diya" | "bat" | "flower"; trim: string }) {
  switch (kind) {
    case "snowflake":
      return (
        <g stroke={trim} strokeWidth="1.6" strokeLinecap="round" opacity="0.9">
          <path d="M100 184 L100 196 M94 187 L106 193 M106 187 L94 193" />
        </g>
      );
    case "diya":
      return (
        <g opacity="0.95">
          <path d="M92 190 Q100 186 108 190 Q106 198 100 198 Q94 198 92 190 Z" fill={trim} />
          <path d="M100 180 Q103 185 100 188 Q97 185 100 180 Z" fill="#ffdd88" />
        </g>
      );
    case "bat":
      return (
        <path
          d="M100 188 Q94 180 86 184 Q92 188 92 192 Q96 188 100 192 Q104 188 108 192 Q108 188 114 184 Q106 180 100 188 Z"
          fill={trim}
          opacity="0.9"
        />
      );
    case "flower":
      return (
        <g fill={trim} opacity="0.95">
          <circle cx="100" cy="186" r="3" />
          <circle cx="95" cy="190" r="3" />
          <circle cx="105" cy="190" r="3" />
          <circle cx="100" cy="193" r="3" />
          <circle cx="100" cy="190" r="2.2" fill="#f4ebdd" />
        </g>
      );
    default:
      return null;
  }
}

/**
 * Original, non-celebrity anime-inspired character art for the Felix
 * companion — NOT final illustrated artwork, but a deliberately premium
 * placeholder: soft layered blonde hair, warm expressive eyes, freckles,
 * an oversized cozy hoodie and headphones, drawn with gradient shading and
 * depth rather than flat chibi shapes.
 *
 * This is still a placeholder. The real asset pipeline (CompanionRenderer,
 * which this file never imports) swaps it for professionally illustrated
 * transparent PNG/WebP frames the moment `asset` is set in animations.ts —
 * nothing in the interaction system changes when that happens. See
 * docs/MASCOT_PIPELINE.md.
 */
interface Props {
  state: CompanionAnimationState;
  outfit: CompanionOutfitId;
  /** Resting mood applied only while `state === "idle"` — any reactive
   * state (talking, working, sad, ...) keeps its own expression as before. */
  expression?: CompanionExpression;
  size: number;
  blinking: boolean;
}

export function CompanionPlaceholderArt({ state, outfit, expression = "calm", size, blinking }: Props) {
  const idleMood = state === "idle" ? expression : "calm";
  const eyesClosed = blinking || state === "sleeping" || state === "sleepy" || idleMood === "sleepy-eyed";
  const eyesHappy = state === "happy" || state === "celebrating" || state === "excited" || idleMood === "cheerful";
  const eyesWide = state === "surprised";
  const mouthOpen = state === "talking" || state === "surprised" || state === "excited";
  const mouthSmall = state === "thinking" || state === "sad" || idleMood === "focused";
  const leaning =
    state === "sleepy" || state === "sleeping" ? 6 : state === "dancing" ? -4 : 0;
  const bob = state === "dancing" || state === "listening-music" || state === "walking";

  const outfitStyle = OUTFIT_STYLES[outfit] ?? OUTFIT_STYLES.default;
  const hoodieBase = outfitStyle.base;
  const hoodieDeep = outfitStyle.deep;
  const hoodieTrim = outfitStyle.trim;
  const headphoneGlow = state === "listening-music";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 230"
      style={{
        transform: `rotate(${leaning}deg)`,
        transition: "transform 0.6s ease",
      }}
    >
      <defs>
        <radialGradient id="felix-skin" cx="42%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#ffe9d2" />
          <stop offset="100%" stopColor="#f6d6b3" />
        </radialGradient>
        <linearGradient id="felix-hair" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f6dfa0" />
          <stop offset="55%" stopColor="#edca7a" />
          <stop offset="100%" stopColor="#dcb15c" />
        </linearGradient>
        <linearGradient id="felix-hair-dark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e9c678" />
          <stop offset="100%" stopColor="#caa050" />
        </linearGradient>
        <linearGradient id="felix-hoodie" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={hoodieBase} />
          <stop offset="100%" stopColor={hoodieDeep} />
        </linearGradient>
      </defs>

      <ellipse cx="100" cy="214" rx="48" ry="9" fill="rgba(0,0,0,0.28)" />

      {/* ---- back hair volume ---- */}
      <path
        d="M46 102 Q38 42 100 32 Q162 42 154 102 Q158 72 144 56 Q122 36 100 38 Q78 36 56 56 Q42 72 46 102 Z"
        fill="url(#felix-hair)"
      />

      {/* ---- body / oversized hoodie ---- */}
      <g style={bob ? { animation: "felix-bob 1.1s ease-in-out infinite" } : undefined}>
        <path
          d="M54 148 Q100 126 146 148 L156 212 Q100 230 44 212 Z"
          fill="url(#felix-hoodie)"
        />
        {/* kangaroo pocket */}
        <path d="M70 182 Q100 192 130 182 L126 206 Q100 214 74 206 Z" fill={hoodieDeep} opacity="0.55" />
        {/* drawstrings */}
        <path d="M92 150 L89 176" stroke={hoodieTrim} strokeWidth="2.5" strokeLinecap="round" />
        <path d="M108 150 L111 176" stroke={hoodieTrim} strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="89" cy="178" r="2.6" fill={hoodieTrim} />
        <circle cx="111" cy="178" r="2.6" fill={hoodieTrim} />
        {/* hood trim + collar */}
        <path d="M58 150 Q100 170 142 150 Q100 180 58 150 Z" fill={hoodieTrim} opacity="0.9" />

        <ArmsAndAccessories state={state} hoodieBase={hoodieBase} hoodieDeep={hoodieDeep} />

        {/* outfit-specific chest accent — drawn after the arms so a raised
            or crossed pose (dancing, waving, celebrating, ...) never hides it */}
        {outfitStyle.accent && <OutfitAccent kind={outfitStyle.accent} trim={hoodieTrim} />}
      </g>

      {/* ---- neck ---- */}
      <rect x="88" y="130" width="24" height="20" rx="8" fill="url(#felix-skin)" />

      {/* ---- head ---- */}
      <ellipse cx="100" cy="94" rx="50" ry="48" fill="url(#felix-skin)" />

      {/* ---- freckles ---- */}
      <g fill="#d99a72" opacity="0.55">
        <circle cx="70" cy="104" r="1.3" />
        <circle cx="75" cy="108" r="1.1" />
        <circle cx="66" cy="110" r="1" />
        <circle cx="130" cy="104" r="1.3" />
        <circle cx="125" cy="108" r="1.1" />
        <circle cx="134" cy="110" r="1" />
      </g>

      {/* ---- blush ---- */}
      <ellipse cx="71" cy="106" rx="9" ry="5.5" fill="#f0a692" opacity="0.4" />
      <ellipse cx="129" cy="106" rx="9" ry="5.5" fill="#f0a692" opacity="0.4" />

      {/* ---- front hair / fluffy layered fringe ---- */}
      <path
        d="M50 86 Q46 38 100 36 Q154 38 150 86 Q146 54 128 48 Q132 60 118 58 Q116 46 100 48 Q84 46 82 58 Q68 60 72 48 Q54 54 50 86 Z"
        fill="url(#felix-hair-dark)"
      />
      <path
        d="M54 80 Q58 50 80 46 Q70 58 76 66 Q64 64 58 72 Q52 76 54 80 Z"
        fill="url(#felix-hair)"
      />
      <path
        d="M146 80 Q142 50 120 46 Q130 58 124 66 Q136 64 142 72 Q148 76 146 80 Z"
        fill="url(#felix-hair)"
      />
      {/* side locks */}
      <path d="M48 86 Q40 112 48 136 Q56 118 54 96 Z" fill="url(#felix-hair)" />
      <path d="M152 86 Q160 112 152 136 Q144 118 146 96 Z" fill="url(#felix-hair)" />

      {/* ---- headphones ---- */}
      <path
        d="M40 86 Q40 30 100 28 Q160 30 160 86"
        fill="none"
        stroke="#2b2730"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <g style={headphoneGlow ? { animation: "felix-glow 1.4s ease-in-out infinite" } : undefined}>
        <circle cx="40" cy="92" r="11" fill="#2b2730" />
        <circle cx="40" cy="92" r="6" fill={hoodieTrim} opacity="0.9" />
        <circle cx="160" cy="92" r="11" fill="#2b2730" />
        <circle cx="160" cy="92" r="6" fill={hoodieTrim} opacity="0.9" />
      </g>

      {/* ---- eyes ---- */}
      {eyesClosed ? (
        <>
          <path d="M76 96 Q86 103 96 96" stroke="#4a3626" strokeWidth="3.2" fill="none" strokeLinecap="round" />
          <path d="M104 96 Q114 103 124 96" stroke="#4a3626" strokeWidth="3.2" fill="none" strokeLinecap="round" />
        </>
      ) : eyesHappy ? (
        <>
          <path d="M74 98 Q84 88 94 98" stroke="#4a3626" strokeWidth="3.4" fill="none" strokeLinecap="round" />
          <path d="M106 98 Q116 88 126 98" stroke="#4a3626" strokeWidth="3.4" fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <ellipse cx="84" cy="98" rx={eyesWide ? 7.5 : 6.5} ry={eyesWide ? 9.5 : 8.5} fill="#5a4330" />
          <ellipse cx="116" cy="98" rx={eyesWide ? 7.5 : 6.5} ry={eyesWide ? 9.5 : 8.5} fill="#5a4330" />
          <ellipse cx="84" cy="96" rx={eyesWide ? 6 : 5} ry={eyesWide ? 7.5 : 6.5} fill="#8a6440" />
          <ellipse cx="116" cy="96" rx={eyesWide ? 6 : 5} ry={eyesWide ? 7.5 : 6.5} fill="#8a6440" />
          <circle cx="86.5" cy="92" r="1.8" fill="#fff" />
          <circle cx="118.5" cy="92" r="1.8" fill="#fff" />
          <circle cx="81.5" cy="100" r="1" fill="#fff" opacity="0.8" />
          <circle cx="113.5" cy="100" r="1" fill="#fff" opacity="0.8" />
          {/* lashes */}
          <path d="M78 90 Q84 87 90 90" stroke="#4a3626" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          <path d="M110 90 Q116 87 122 90" stroke="#4a3626" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        </>
      )}

      {/* ---- mouth ---- */}
      {mouthOpen ? (
        <ellipse cx="100" cy="118" rx="7.5" ry="6.5" fill="#8a4a3f" />
      ) : mouthSmall ? (
        <circle cx="100" cy="118" r="2.2" fill="#8a4a3f" />
      ) : (
        <path d="M91 115 Q100 121 109 115" stroke="#8a4a3f" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      )}

      {/* ---- state overlays ---- */}
      {state === "sleeping" && (
        <text x="142" y="44" fontSize="18" fill="#d7ad65" fontFamily="ui-serif, serif" fontStyle="italic">
          Z z
        </text>
      )}
      {state === "listening-music" && (
        <text x="134" y="40" fontSize="22" fill="#d7ad65" fontFamily="ui-serif, serif">
          ♪
        </text>
      )}
      {(state === "celebrating" || state === "dancing") && (
        <g fill="#d7ad65" opacity="0.85">
          <circle cx="36" cy="46" r="3" />
          <circle cx="164" cy="50" r="2.4" />
          <circle cx="150" cy="30" r="2" />
          <circle cx="50" cy="28" r="2" />
        </g>
      )}
      {state === "surprised" && (
        <ellipse cx="146" cy="76" rx="3" ry="5" fill="#cfe4f0" opacity="0.8" />
      )}
      {state === "sad" && (
        <ellipse cx="90" cy="110" rx="2" ry="4" fill="#a8d4e8" opacity="0.8" />
      )}

      <style>{`
        @keyframes felix-bob { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }
        @keyframes felix-glow { 0%,100% { opacity: 1; } 50% { opacity: 0.55; } }
      `}</style>
    </svg>
  );
}

/** Pose-specific arms + held accessories, layered over the finished hoodie body. */
function ArmsAndAccessories({
  state,
  hoodieBase,
  hoodieDeep,
}: {
  state: CompanionAnimationState;
  hoodieBase: string;
  hoodieDeep: string;
}) {
  const sleeve = hoodieBase;

  switch (state) {
    case "waving":
      return (
        <>
          <path d="M58 158 Q28 142 20 106 Q18 98 28 98 Q37 98 40 110 Q46 140 68 160 Z" fill={sleeve} />
          <path d="M142 158 Q160 178 156 200 Q150 206 142 198 Q136 178 128 162 Z" fill={sleeve} />
        </>
      );
    case "celebrating":
    case "excited":
      return (
        <>
          <path d="M60 156 Q34 128 30 92 Q29 84 38 86 Q46 88 47 100 Q52 130 72 158 Z" fill={sleeve} />
          <path d="M140 156 Q166 128 170 92 Q171 84 162 86 Q154 88 153 100 Q148 130 128 158 Z" fill={sleeve} />
        </>
      );
    case "dancing":
      return (
        <>
          <path d="M58 158 Q30 150 26 118 Q25 110 34 110 Q42 110 44 122 Q48 146 68 160 Z" fill={sleeve} />
          <path d="M142 158 Q168 136 166 100 Q166 92 157 93 Q149 95 149 106 Q148 134 128 158 Z" fill={sleeve} />
        </>
      );
    case "thinking":
      return (
        <>
          <path d="M60 158 Q50 130 70 112 Q78 106 82 114 Q86 122 78 128 Q68 136 72 160 Z" fill={sleeve} />
          <path d="M142 158 Q160 178 156 200 Q150 206 142 198 Q136 178 128 162 Z" fill={sleeve} />
        </>
      );
    case "sad":
      return (
        <>
          <path d="M58 158 Q48 182 52 206 Q58 210 62 202 Q64 182 70 164 Z" fill={sleeve} />
          <path d="M142 158 Q152 182 148 206 Q142 210 138 202 Q136 182 130 164 Z" fill={sleeve} />
        </>
      );
    case "working":
      return (
        <>
          <rect x="78" y="178" width="44" height="26" rx="4" fill="#2b2730" opacity="0.85" />
          <rect x="82" y="182" width="36" height="16" rx="2" fill="#6ba6c9" opacity="0.65" />
          <path d="M58 158 Q48 178 60 192 Q68 198 76 190 Q70 176 72 162 Z" fill={sleeve} />
          <path d="M142 158 Q152 178 140 192 Q132 198 124 190 Q130 176 128 162 Z" fill={sleeve} />
        </>
      );
    case "reading":
      return (
        <>
          <path d="M62 170 L60 196 Q80 206 100 200 Q100 186 96 176 Z" fill="#d7ad65" opacity="0.9" />
          <path d="M138 170 L140 196 Q120 206 100 200 Q100 186 104 176 Z" fill="#c79a56" opacity="0.9" />
          <rect x="94" y="178" width="12" height="20" fill="#f4ebdd" opacity="0.8" />
          <path d="M58 158 Q50 176 62 190 Q68 194 74 186 Q70 172 72 162 Z" fill={sleeve} />
          <path d="M142 158 Q150 176 138 190 Q132 194 126 186 Q130 172 128 162 Z" fill={sleeve} />
        </>
      );
    case "studying":
      return (
        <>
          <rect x="72" y="182" width="56" height="18" rx="2" fill="#f4ebdd" opacity="0.85" />
          <line x1="100" y1="182" x2="100" y2="200" stroke="#d7ad65" strokeWidth="1.5" />
          <path d="M58 158 Q50 178 62 192 Q68 196 74 188 Q70 174 72 162 Z" fill={sleeve} />
          <path d="M142 158 Q150 176 142 188 Q150 180 152 170 Q150 162 142 160 Z" fill={sleeve} />
          <line x1="150" y1="166" x2="156" y2="160" stroke="#8a6440" strokeWidth="2.4" strokeLinecap="round" />
        </>
      );
    case "walking":
      return (
        <>
          <path d="M58 158 Q42 170 40 192 Q44 198 52 192 Q58 178 70 164 Z" fill={sleeve} />
          <path d="M142 158 Q158 170 160 192 Q156 198 148 192 Q142 178 130 164 Z" fill={sleeve} />
        </>
      );
    case "sleeping":
    case "sleepy":
      return (
        <>
          <path d="M60 160 Q80 172 100 168 Q120 172 140 160 L136 184 Q100 196 64 184 Z" fill={hoodieDeep} opacity="0.5" />
        </>
      );
    case "listening-music":
      return (
        <>
          <path d="M58 158 Q46 172 52 192 Q58 198 66 190 Q66 176 72 164 Z" fill={sleeve} />
          <path d="M142 158 Q154 172 148 192 Q142 198 134 190 Q134 176 128 164 Z" fill={sleeve} />
        </>
      );
    default:
      return (
        <>
          <path d="M58 158 Q42 176 46 200 Q52 206 58 198 Q62 180 70 162 Z" fill={sleeve} />
          <path d="M142 158 Q158 176 154 200 Q148 206 142 198 Q138 180 130 162 Z" fill={sleeve} />
        </>
      );
  }
}
