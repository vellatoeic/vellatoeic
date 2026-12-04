// 벨라토익 둘러보기 지도 그림 (2026-12-02, 직접 그린 SVG — 종이를 오려 붙인 듯 흰 테두리 + 하늘색 계열)
// 그림마다 viewBox 200x160. 색은 사이트 하늘색 계열(#12405c · #2b8fc7 · #9fd8f5 · #eaf6fd) + 포인트 노랑(#ffd23f) · 분홍(#ff9fb5).
const INK = "#12405c", DEEP = "#2b8fc7", SKY = "#9fd8f5", PALE = "#eaf6fd", SUN = "#ffd23f", PINK = "#ff9fb5", WHITE = "#ffffff";
const base = { stroke: INK, strokeWidth: 3, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

const Frame = ({ children }: { children: React.ReactNode }) => (
  <svg viewBox="0 0 200 160" className="tour-art" aria-hidden="true">
    <ellipse cx="100" cy="148" rx="78" ry="8" fill="rgba(18,64,92,.12)" />
    {children}
  </svg>
);
const Win = ({ x, y, w = 16, h = 18, fill = SKY }: { x: number; y: number; w?: number; h?: number; fill?: string }) => <rect x={x} y={y} width={w} height={h} rx="3" fill={fill} {...base} strokeWidth={2.5} />;

// YBM 서면센터: 높은 학원 건물 + 깃발
export const CenterArt = () => (
  <Frame>
    <rect x="52" y="34" width="96" height="112" rx="6" fill={WHITE} {...base} />
    <rect x="52" y="34" width="96" height="20" rx="6" fill={DEEP} {...base} />
    <text x="100" y="49" textAnchor="middle" fontSize="12" fontWeight="800" fill={WHITE}>YBM</text>
    {[62, 86, 110].map((y) => [64, 92, 120].map((x) => <Win key={`${x}-${y}`} x={x} y={y} />))}
    <rect x="88" y="120" width="24" height="26" rx="4" fill={SUN} {...base} />
    <line x1="140" y1="34" x2="140" y2="10" {...base} />
    <path d="M140 10 L164 17 L140 24 Z" fill={PINK} {...base} strokeWidth={2.5} />
    <rect x="30" y="104" width="22" height="42" rx="4" fill={PALE} {...base} />
    <rect x="148" y="92" width="24" height="54" rx="4" fill={PALE} {...base} />
  </Frame>
);

// 불라방: 큰 화면이 달린 집 (라이브 수업)
export const LiveArt = () => (
  <Frame>
    <path d="M40 78 L100 30 L160 78 Z" fill={DEEP} {...base} />
    <rect x="50" y="76" width="100" height="70" rx="6" fill={WHITE} {...base} />
    <rect x="64" y="88" width="72" height="42" rx="6" fill={INK} {...base} />
    <path d="M93 99 L113 109 L93 119 Z" fill={WHITE} />
    <circle cx="128" cy="95" r="4" fill="#ff5a6e" />
    <line x1="100" y1="30" x2="100" y2="12" {...base} />
    <path d="M86 16 Q100 2 114 16" fill="none" {...base} strokeWidth={2.5} />
    <path d="M78 22 Q100 -4 122 22" fill="none" {...base} strokeWidth={2.5} opacity=".5" />
  </Frame>
);

// YBM 인강: 노트북 모양 건물
export const OnlineArt = () => (
  <Frame>
    <rect x="46" y="36" width="108" height="78" rx="8" fill={WHITE} {...base} />
    <rect x="56" y="46" width="88" height="58" rx="4" fill={PALE} {...base} strokeWidth={2.5} />
    <rect x="66" y="56" width="40" height="8" rx="4" fill={DEEP} />
    <rect x="66" y="70" width="64" height="6" rx="3" fill={SKY} />
    <rect x="66" y="82" width="52" height="6" rx="3" fill={SKY} />
    <path d="M30 114 H170 L160 136 H40 Z" fill={SKY} {...base} />
    <rect x="86" y="121" width="28" height="6" rx="3" fill={WHITE} {...base} strokeWidth={2} />
  </Frame>
);

// 명예의 광장: 트로피 기념탑
export const PlazaArt = () => (
  <Frame>
    <rect x="46" y="124" width="108" height="22" rx="5" fill={PALE} {...base} />
    <rect x="66" y="104" width="68" height="22" rx="5" fill={WHITE} {...base} />
    <rect x="92" y="84" width="16" height="22" fill={SUN} {...base} />
    <path d="M70 30 H130 V52 Q130 84 100 86 Q70 84 70 52 Z" fill={SUN} {...base} />
    <path d="M70 38 H54 Q52 60 72 62" fill="none" {...base} />
    <path d="M130 38 H146 Q148 60 128 62" fill="none" {...base} />
    <path d="M100 42 L105 53 L117 54 L108 62 L111 74 L100 67 L89 74 L92 62 L83 54 L95 53 Z" fill={WHITE} {...base} strokeWidth={2} />
    <path d="M28 96 l4 8 l8 1 l-6 6 l2 8 l-8 -4 l-8 4 l2 -8 l-6 -6 l8 -1 Z" fill={PINK} {...base} strokeWidth={2} />
    <path d="M172 72 l3 6 l7 1 l-5 5 l1 7 l-6 -3 l-6 3 l1 -7 l-5 -5 l7 -1 Z" fill={SKY} {...base} strokeWidth={2} />
  </Frame>
);

// 반 찾기 안내소: 갈림길 표지판
export const FinderArt = () => (
  <Frame>
    <rect x="94" y="26" width="12" height="120" rx="4" fill={WHITE} {...base} />
    <path d="M106 36 H156 L170 50 L156 64 H106 Z" fill={DEEP} {...base} />
    <text x="134" y="55" textAnchor="middle" fontSize="13" fontWeight="800" fill={WHITE}>시작반</text>
    <path d="M94 72 H44 L30 86 L44 100 H94 Z" fill={SUN} {...base} />
    <text x="66" y="91" textAnchor="middle" fontSize="13" fontWeight="800" fill={INK}>문풀반</text>
    <path d="M106 106 H150 L162 118 L150 130 H106 Z" fill={PINK} {...base} />
    <text x="130" y="123" textAnchor="middle" fontSize="12" fontWeight="800" fill={INK}>속성반</text>
    <circle cx="100" cy="22" r="8" fill={SKY} {...base} />
  </Frame>
);

// 특강 극장: 천막 지붕 극장
export const TheaterArt = () => (
  <Frame>
    <rect x="42" y="70" width="116" height="76" rx="6" fill={WHITE} {...base} />
    <path d="M34 70 Q100 14 166 70 Z" fill={PINK} {...base} />
    <path d="M66 70 Q100 30 134 70" fill="none" {...base} strokeWidth={2.5} />
    <rect x="58" y="82" width="84" height="26" rx="5" fill={INK} {...base} />
    <text x="100" y="100" textAnchor="middle" fontSize="13" fontWeight="800" fill={SUN}>SPECIAL</text>
    <rect x="88" y="116" width="24" height="30" rx="4" fill={SUN} {...base} />
    {[66, 126].map((x) => <Win key={x} x={x} y={118} w={14} h={16} />)}
    {[50, 74, 100, 126, 150].map((x) => <circle key={x} cx={x} cy={74} r="3.5" fill={SUN} stroke={INK} strokeWidth="1.5" />)}
  </Frame>
);

// 벨라쌤 소개 건물: 구름 굴뚝 오두막
export const TeacherArt = () => (
  <Frame>
    <path d="M36 82 L100 34 L164 82 Z" fill={SKY} {...base} />
    <rect x="50" y="80" width="100" height="66" rx="6" fill={WHITE} {...base} />
    <rect x="124" y="42" width="14" height="26" fill={WHITE} {...base} />
    <path d="M131 30 q-10 -2 -8 -10 q2 -8 10 -6 q4 -8 12 -4 q8 4 4 12 q6 6 -2 10 Z" fill={WHITE} {...base} strokeWidth={2.5} />
    <rect x="62" y="112" width="24" height="34" rx="4" fill={DEEP} {...base} />
    <circle cx="80" cy="130" r="2.5" fill={SUN} />
    <Win x={100} y={96} w={36} h={26} fill={PALE} />
    <path d="M110 114 q8 -12 16 0" fill="none" stroke={PINK} strokeWidth="3" strokeLinecap="round" />
    <path d="M118 104 l1.5 3 l3.5 .5 l-2.5 2.5 l.5 3.5 l-3 -1.7 l-3 1.7 l.5 -3.5 l-2.5 -2.5 l3.5 -.5 Z" fill={SUN} />
  </Frame>
);

// 토익 접수처: 달력이 걸린 매표소
export const ExamArt = () => (
  <Frame>
    <rect x="44" y="70" width="112" height="76" rx="6" fill={WHITE} {...base} />
    <path d="M36 70 H164 L152 44 H48 Z" fill={DEEP} {...base} />
    <text x="100" y="63" textAnchor="middle" fontSize="13" fontWeight="800" fill={WHITE}>TOEIC</text>
    <rect x="60" y="84" width="46" height="46" rx="5" fill={PALE} {...base} />
    <rect x="60" y="84" width="46" height="12" rx="5" fill={PINK} {...base} strokeWidth={2.5} />
    {[70, 83, 96].map((x) => [104, 116].map((y) => <rect key={`${x}-${y}`} x={x - 4} y={y - 4} width="8" height="8" rx="2" fill={x === 83 && y === 116 ? SUN : SKY} />))}
    <rect x="118" y="90" width="26" height="56" rx="4" fill={SUN} {...base} />
    <circle cx="124" cy="120" r="2.5" fill={INK} />
    <path d="M150 30 l3 6 l7 1 l-5 5 l1 7 l-6 -3 l-6 3 l1 -7 l-5 -5 l7 -1 Z" fill={SUN} {...base} strokeWidth={2} />
  </Frame>
);

// 환영 인사 대표 그림: 반짝이는 큰 별 (2026-12-02 Vella)
export const StarArt = () => (
  <svg viewBox="0 0 200 170" className="tour-art" aria-hidden="true">
    <ellipse cx="100" cy="158" rx="54" ry="7" fill="rgba(18,64,92,.12)" />
    <path d="M100 14 L123 62 L176 69 L137 106 L147 158 L100 133 L53 158 L63 106 L24 69 L77 62 Z" fill={SUN} {...base} strokeWidth={4} />
    <path d="M100 34 L116 68 L152 73 L126 98 L132 134 L100 117 Z" fill="#ffe37a" />
    <circle cx="84" cy="88" r="5" fill={INK} /><circle cx="116" cy="88" r="5" fill={INK} />
    <circle cx="86" cy="86" r="1.6" fill={WHITE} /><circle cx="118" cy="86" r="1.6" fill={WHITE} />
    <path d="M90 101 q10 9 20 0" fill="none" {...base} />
    <circle cx="74" cy="100" r="5" fill={PINK} opacity=".7" /><circle cx="126" cy="100" r="5" fill={PINK} opacity=".7" />
    <path d="M30 26 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3 Z" fill={SKY} {...base} strokeWidth={2} />
    <path d="M170 22 l2.5 6 l6 2.5 l-6 2.5 l-2.5 6 l-2.5 -6 l-6 -2.5 l6 -2.5 Z" fill={PINK} {...base} strokeWidth={2} />
    <path d="M178 118 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 Z" fill={SKY} {...base} strokeWidth={2} />
  </svg>
);

// 배경 소품
export const Cloud = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 120 60" className={className} aria-hidden="true"><path d="M24 50 q-20 0 -18 -16 q2 -14 18 -12 q4 -16 22 -14 q14 2 16 14 q10 -8 22 0 q10 6 6 16 q14 2 10 12 Z" fill="#fff" opacity=".95" /></svg>
);
export const Tree = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 40 56" className={className} aria-hidden="true"><rect x="17" y="34" width="6" height="20" rx="2" fill="#7fa6bd" /><circle cx="20" cy="22" r="16" fill="#bfe6f8" stroke="#7fbfe3" strokeWidth="2" /></svg>
);
