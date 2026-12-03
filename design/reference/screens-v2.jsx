// TorcidaRank — Conceito v2 (design system do briefing premium)
// Navy #061521 · Ciano #00D5FF · Dourado #FFC928 · Sora + Inter
// Phone 380×824 · bordas sutis · zero sombra pesada

// ── tokens ──────────────────────────────────────────────────
const V = {
  bg:      '#061521',
  bg2:     '#071A2A',
  card:    '#0B1F33',
  cardHi:  '#102B45',
  cardDk:  '#081827',
  border:  'rgba(255,255,255,0.08)',
  borderCy:'rgba(0,213,255,0.35)',
  borderGd:'rgba(255,201,40,0.45)',
  cyan:    '#00D5FF',
  cyan2:   '#19BDEB',
  gold:    '#FFC928',
  goldDk:  '#D99B00',
  goldDim: 'rgba(255,201,40,0.10)',
  cyanDim: 'rgba(0,213,255,0.10)',
  t1:      '#F4F8FF',
  t2:      '#8FA7C2',
  t3:      '#5F748C',
  err:     '#FF4D5E',
  ok:      '#34D399',
};
const TITLE = "'Sora', system-ui, sans-serif";
const BODY  = "'Inter', system-ui, sans-serif";
const NUM   = { fontVariantNumeric: 'tabular-nums', fontFeatureSettings: "'tnum'" };

const v2Frame = {
  width: 380, height: 824, background: V.bg, color: V.t1,
  overflow: 'hidden', position: 'relative', fontFamily: BODY,
  fontSize: 14, fontWeight: 400, display: 'flex', flexDirection: 'column',
};

// ── shared atoms ────────────────────────────────────────────
const V2Icon = ({ name, size = 18, color = 'currentColor', fill = 0, weight = 400 }) => (
  <span className="material-symbols-rounded" style={{
    fontSize: size, color, lineHeight: 1, userSelect: 'none',
    fontVariationSettings: `'FILL' ${fill}, 'wght' ${weight}, 'GRAD' 0, 'opsz' 24`,
  }}>{name}</span>
);

const V2Status = () => (
  <div style={{
    height: 30, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '0 22px', fontSize: 12.5, fontWeight: 600, color: V.t1, flexShrink: 0, ...NUM,
  }}>
    <span>9:41</span>
    <div style={{ display: 'flex', gap: 5, alignItems: 'center', opacity: 0.9 }}>
      <V2Icon name="network_cell" size={13} />
      <V2Icon name="wifi" size={13} />
      <V2Icon name="battery_full" size={14} />
    </div>
  </div>
);

const Wordmark = ({ size = 15 }) => (
  <span style={{ fontFamily: TITLE, fontWeight: 700, fontSize: size, letterSpacing: 0.6 }}>
    <span style={{ color: V.gold }}>TORCIDA</span>
    <span style={{ color: V.t1 }}>RANK</span>
  </span>
);

// active tab tint: gold on ranking/perfil, cyan on mapa/stats
const V2Nav = ({ active = 'mapa' }) => {
  const tabs = [
    { id: 'mapa',    label: 'Mapa',    icon: 'map',         tint: V.cyan },
    { id: 'ranking', label: 'Ranking', icon: 'leaderboard', tint: V.gold },
    { id: 'stats',   label: 'Stats',   icon: 'bar_chart',   tint: V.cyan },
    { id: 'perfil',  label: 'Perfil',  icon: 'person',      tint: V.gold },
  ];
  return (
    <div style={{
      height: 76, borderTop: '1px solid rgba(255,255,255,0.06)',
      background: 'rgba(6,21,33,0.92)', backdropFilter: 'blur(8px)',
      display: 'flex', alignItems: 'flex-start', paddingTop: 11, flexShrink: 0, zIndex: 5,
    }}>
      {tabs.map(t => {
        const on = t.id === active;
        return (
          <div key={t.id} style={{
            flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5,
            color: on ? t.tint : V.t3, position: 'relative',
          }}>
            <V2Icon name={t.icon} size={23} fill={on ? 1 : 0} weight={on ? 600 : 400} />
            <span style={{ fontSize: 11, fontWeight: on ? 700 : 500, letterSpacing: 0.2 }}>{t.label}</span>
            {on && <div style={{ position: 'absolute', bottom: -11, width: 18, height: 3, borderRadius: 2, background: t.tint }} />}
          </div>
        );
      })}
    </div>
  );
};

// monogram disc
const Crest = ({ sigla, color, size = 34, ring = false }) => (
  <div style={{
    width: size, height: size, borderRadius: '50%', background: color,
    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
    fontFamily: TITLE, fontWeight: 700, fontSize: size * 0.28, color: '#fff', letterSpacing: 0.3,
    boxShadow: 'inset 0 0 0 0.5px rgba(255,255,255,0.18)',
    ...(ring ? { outline: `1.5px solid ${V.borderGd}`, outlineOffset: 1.5 } : {}),
  }}>{sigla}</div>
);

const CLUBS = {
  COR: '#101010', FLA: '#C8102E', CAM: '#161616', GRE: '#0A6BB0',
  CAP: '#C8102E', BAH: '#1B5FB0', SPT: '#C8102E', FOR: '#0A4DA2',
};

// ── 1. MAPA ─────────────────────────────────────────────────
const MapV2 = () => {
  const [level, setLevel] = React.useState('Estado');
  const dots = [
    { x: 184, y: 412, r: 64, grad: 'peak', a: 1 },
    { x: 214, y: 378, r: 40, grad: 'mid',  a: 0.9 },
    { x: 160, y: 360, r: 32, grad: 'mid',  a: 0.8 },
    { x: 150, y: 470, r: 30, grad: 'low',  a: 0.9 },
    { x: 236, y: 268, r: 34, grad: 'low',  a: 0.8 },
    { x: 110, y: 318, r: 26, grad: 'low',  a: 0.7 },
    { x: 150, y: 178, r: 28, grad: 'low',  a: 0.7 },
    { x: 224, y: 182, r: 22, grad: 'low',  a: 0.6 },
    { x: 286, y: 220, r: 20, grad: 'low',  a: 0.6 },
  ];
  return (
    <div style={{ ...v2Frame, background: V.bg }}>
      <V2Status />

      {/* MAP layer */}
      <div style={{ position: 'absolute', inset: 0, top: 30 }}>
        <svg viewBox="0 0 380 640" preserveAspectRatio="xMidYMid slice" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
          <defs>
            <radialGradient id="v2low" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#00B4FF" stopOpacity="0.40" />
              <stop offset="55%" stopColor="#0078FF" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#0078FF" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="v2mid" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={V.cyan} stopOpacity="0.62" />
              <stop offset="55%" stopColor={V.cyan} stopOpacity="0.22" />
              <stop offset="100%" stopColor={V.cyan} stopOpacity="0" />
            </radialGradient>
            <radialGradient id="v2peak" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
              <stop offset="22%" stopColor={V.gold} stopOpacity="0.62" />
              <stop offset="55%" stopColor={V.gold} stopOpacity="0.28" />
              <stop offset="100%" stopColor={V.gold} stopOpacity="0" />
            </radialGradient>
            <filter id="v2blur"><feGaussianBlur stdDeviation="7" /></filter>
          </defs>

          {/* terra base */}
          <rect x="0" y="0" width="380" height="640" fill={V.bg} />
          {/* Brasil silhueta — destaque sutil + borda ciano */}
          <path
            d="M 110,140 Q 95,165 100,200 L 90,240 Q 85,275 95,310 L 105,355 Q 110,400 130,440 L 140,480 Q 150,510 175,520 L 200,510 Q 230,505 245,475 L 260,440 Q 275,410 280,370 L 295,330 Q 310,290 305,250 L 295,210 Q 290,180 270,165 L 250,150 Q 220,140 195,142 L 165,138 Q 135,135 110,140 Z"
            fill="#123A5A" fillOpacity="0.5"
            stroke="rgba(0,213,255,0.5)" strokeWidth="1" />

          {/* labels de estado */}
          <text x="155" y="195" fill="rgba(244,248,255,0.30)" fontSize="9" fontFamily="Inter" letterSpacing="1.5">PARÁ</text>
          <text x="225" y="200" fill="rgba(244,248,255,0.30)" fontSize="9" fontFamily="Inter" letterSpacing="1.5">MARANHÃO</text>
          <text x="118" y="335" fill="rgba(244,248,255,0.30)" fontSize="9" fontFamily="Inter" letterSpacing="1.5">MATO GROSSO</text>
          <text x="244" y="285" fill="rgba(244,248,255,0.30)" fontSize="9" fontFamily="Inter" letterSpacing="1.5">BAHIA</text>
          <text x="160" y="396" fill="rgba(244,248,255,0.30)" fontSize="9" fontFamily="Inter" letterSpacing="1.5">MINAS GERAIS</text>
          <text x="150" y="448" fill="rgba(244,248,255,0.55)" fontSize="9.5" fontFamily="Inter" letterSpacing="1.5" fontWeight="600">SÃO PAULO</text>

          {/* heatmap */}
          <g filter="url(#v2blur)">
            {dots.map((d, i) => (
              <circle key={i} cx={d.x} cy={d.y} r={d.r} fill={`url(#v2${d.grad})`} opacity={d.a} />
            ))}
          </g>
          {/* núcleo do pico */}
          <circle cx="184" cy="412" r="5" fill="#fff" />
          <circle cx="184" cy="412" r="11" fill="none" stroke={V.gold} strokeWidth="1" opacity="0.7" />
        </svg>

        {/* gradiente legibilidade topo/base */}
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 150, background: `linear-gradient(${V.bg}, rgba(6,21,33,0))`, pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 220, background: `linear-gradient(rgba(6,21,33,0), ${V.bg})`, pointerEvents: 'none' }} />
      </div>

      {/* HEADER */}
      <div style={{ position: 'relative', zIndex: 2, padding: '8px 20px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Wordmark size={16} />
        <div style={{
          width: 38, height: 38, borderRadius: 12, background: 'rgba(8,24,39,0.7)',
          border: `1px solid ${V.borderCy}`, display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <V2Icon name="tune" size={19} color={V.cyan} />
        </div>
      </div>

      {/* LEVEL SELECTOR */}
      <div style={{ position: 'relative', zIndex: 2, padding: '12px 20px 0' }}>
        <div style={{
          display: 'flex', gap: 4, padding: 4, borderRadius: 13,
          background: 'rgba(8,24,39,0.7)', border: `1px solid ${V.border}`,
        }}>
          {['Estado', 'Município', 'Bairro'].map(l => {
            const on = level === l;
            return (
              <button key={l} onClick={() => setLevel(l)} style={{
                flex: 1, height: 34, borderRadius: 10, border: 'none', cursor: 'pointer',
                fontFamily: BODY, fontSize: 12.5, fontWeight: on ? 700 : 500,
                background: on ? V.goldDim : 'transparent',
                color: on ? V.gold : V.t2,
                boxShadow: on ? `inset 0 0 0 1px ${V.borderGd}` : 'none',
              }}>{l}</button>
            );
          })}
        </div>
      </div>

      <div style={{ flex: 1 }} />

      {/* CARD TERRITÓRIO DOMINANTE */}
      <div style={{ position: 'relative', zIndex: 2, padding: '0 16px 14px' }}>
        <div style={{
          background: 'rgba(8,24,39,0.9)', backdropFilter: 'blur(10px)',
          borderRadius: 22, border: `1px solid ${V.borderGd}`,
          padding: '16px 18px 18px', position: 'relative',
          boxShadow: '0 8px 30px rgba(0,0,0,0.4)',
        }}>
          {/* pointer ao hotspot SP */}
          <div style={{
            position: 'absolute', left: '46%', top: -7, width: 0, height: 0,
            borderLeft: '7px solid transparent', borderRight: '7px solid transparent',
            borderBottom: '7px solid rgba(8,24,39,0.9)',
          }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 8 }}>
            <V2Icon name="local_fire_department" size={14} color={V.gold} fill={1} />
            <span style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: 1.6, color: V.gold }}>TERRITÓRIO DOMINANTE</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Crest sigla="COR" color={CLUBS.COR} size={42} ring />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: TITLE, fontSize: 22, fontWeight: 700, lineHeight: 1.05 }}>São Paulo</div>
              <div style={{ fontSize: 12.5, color: V.t2, marginTop: 2 }}>
                <span style={{ color: V.t1, fontWeight: 600 }}>Corinthians</span> lidera na região
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 0, marginTop: 14, paddingTop: 13, borderTop: `1px solid ${V.border}` }}>
            <V2MetricInline value="#1"    label="ranking"     tint={V.gold} />
            <V2Sep />
            <V2MetricInline value="12.4k" label="torcedores"  tint={V.cyan} />
            <V2Sep />
            <V2MetricInline value="64"    label="bairros"     tint={V.cyan} />
          </div>
        </div>
      </div>

      <V2Nav active="mapa" />
    </div>
  );
};

const V2Sep = () => <div style={{ width: 1, background: V.border, margin: '2px 0' }} />;
const V2MetricInline = ({ value, label, tint }) => (
  <div style={{ flex: 1, textAlign: 'center' }}>
    <div style={{ fontFamily: TITLE, fontSize: 18, fontWeight: 700, color: tint, ...NUM }}>{value}</div>
    <div style={{ fontSize: 10.5, color: V.t3, marginTop: 2 }}>{label}</div>
  </div>
);

// ── 2. RANKING ──────────────────────────────────────────────
const RANK = [
  { rank: 1, sigla: 'COR', city: 'São Paulo · SP',       hood: 'Itaquera',   n: '12.4k', pct: 1.00 },
  { rank: 2, sigla: 'FLA', city: 'Rio de Janeiro · RJ',  hood: 'Tijuca',     n: '9.820', pct: 0.79 },
  { rank: 3, sigla: 'CAM', city: 'Belo Horizonte · MG',  hood: 'Savassi',    n: '7.150', pct: 0.58 },
  { rank: 4, sigla: 'GRE', city: 'Porto Alegre · RS',    hood: 'Moinhos',    n: '5.940', pct: 0.48 },
  { rank: 5, sigla: 'CAP', city: 'Curitiba · PR',        hood: 'Batel',      n: '4.820', pct: 0.39 },
  { rank: 6, sigla: 'BAH', city: 'Salvador · BA',        hood: 'Pituba',     n: '4.310', pct: 0.35 },
];
const podiumTint = (r) => r === 1 ? V.gold : r === 2 ? '#C9D4E3' : r === 3 ? '#C98A3C' : V.t3;
const podiumBorder = (r) => r === 1 ? V.borderGd : r === 2 ? 'rgba(201,212,227,0.30)' : r === 3 ? 'rgba(201,138,60,0.35)' : V.border;

const RankTab = ({ children, on }) => (
  <button style={{
    border: 'none', background: 'transparent', cursor: 'pointer', fontFamily: BODY,
    fontSize: 14, fontWeight: on ? 700 : 500, color: on ? V.gold : V.t2,
    padding: '0 0 8px', position: 'relative',
  }}>
    {children}
    {on && <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, borderRadius: 2, background: V.gold }} />}
  </button>
);

const FilterChip = ({ icon, children, on }) => (
  <div style={{
    display: 'flex', alignItems: 'center', gap: 6, height: 32, padding: '0 12px', borderRadius: 10,
    border: `1px solid ${on ? V.borderCy : V.border}`, background: on ? V.cyanDim : 'transparent',
    fontSize: 12.5, fontWeight: 500, color: on ? V.cyan : V.t2, whiteSpace: 'nowrap',
  }}>
    <V2Icon name={icon} size={14} color={on ? V.cyan : V.t2} />
    {children}
  </div>
);

const RankRow = ({ item }) => {
  const top = item.rank <= 3;
  const tint = podiumTint(item.rank);
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 13, padding: '0 14px', height: top ? 70 : 58,
      borderRadius: 14, background: item.rank === 1 ? V.cardHi : V.card,
      border: `1px solid ${podiumBorder(item.rank)}`,
    }}>
      <div style={{ width: 26, textAlign: 'center', fontFamily: TITLE, fontSize: top ? 19 : 16, fontWeight: 700, color: tint, ...NUM }}>{item.rank}</div>
      <Crest sigla={item.sigla} color={CLUBS[item.sigla]} size={top ? 40 : 32} ring={item.rank === 1} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: V.t1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.city}</div>
        <div style={{ fontSize: 11.5, color: V.t3, marginTop: 1 }}>{item.hood}</div>
        <div style={{ height: 3, borderRadius: 2, background: 'rgba(255,255,255,0.06)', marginTop: 7, overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${item.pct * 100}%`, borderRadius: 2, background: item.rank === 1 ? V.gold : V.cyan, opacity: item.rank === 1 ? 1 : 0.7 }} />
        </div>
      </div>
      <div style={{ textAlign: 'right' }}>
        <div style={{ fontFamily: TITLE, fontSize: top ? 16 : 14.5, fontWeight: 700, color: item.rank === 1 ? V.gold : V.cyan, ...NUM }}>{item.n}</div>
        <div style={{ fontSize: 9.5, color: V.t3, letterSpacing: 0.3 }}>torcedores</div>
      </div>
    </div>
  );
};

const RankingV2 = () => (
  <div style={v2Frame}>
    <V2Status />
    <div style={{ padding: '6px 20px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <span style={{ fontSize: 11, letterSpacing: 2, fontWeight: 600, color: V.t3 }}>RANKING</span>
      <V2Icon name="tune" size={20} color={V.cyan} />
    </div>
    <div style={{ padding: '10px 20px 0' }}>
      <div style={{ fontFamily: TITLE, fontSize: 25, fontWeight: 700, lineHeight: 1.1 }}>
        Cidades <span style={{ color: V.gold }}>mais quentes</span>
      </div>
    </div>
    {/* tabs */}
    <div style={{ display: 'flex', gap: 22, padding: '16px 20px 0', borderBottom: `1px solid ${V.border}`, marginBottom: 14 }}>
      <RankTab on>Município</RankTab>
      <RankTab>Estado</RankTab>
      <RankTab>Bairro</RankTab>
    </div>
    {/* filters */}
    <div style={{ display: 'flex', gap: 8, padding: '0 20px 14px' }}>
      <FilterChip icon="public" on>Brasil</FilterChip>
      <FilterChip icon="sports_soccer">Todos os times</FilterChip>
      <FilterChip icon="event">Mês</FilterChip>
    </div>
    {/* list */}
    <div style={{ flex: 1, padding: '0 20px', display: 'flex', flexDirection: 'column', gap: 9, overflow: 'hidden' }}>
      {RANK.map(it => <RankRow key={it.rank} item={it} />)}
    </div>
    <div style={{ height: 14 }} />
    <V2Nav active="ranking" />
  </div>
);

// ── 3. ESTATÍSTICAS ─────────────────────────────────────────
const v2FrameTall = { ...v2Frame, height: 1240 };

// card wrapper
const ChartCard = ({ title, sub, legend, children }) => (
  <div style={{ background: V.card, border: `1px solid ${V.border}`, borderRadius: 16, padding: '14px 16px 16px' }}>
    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 }}>
      <div>
        <div style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: 1.2, color: V.t3 }}>{title}</div>
        {sub && <div style={{ fontSize: 14, fontWeight: 600, color: V.t1, marginTop: 2 }}>{sub}</div>}
      </div>
      {legend}
    </div>
    {children}
  </div>
);

// dados
const SEX = [
  { label: 'Masculino', pct: 0.61, color: V.cyan },
  { label: 'Feminino',  pct: 0.37, color: V.gold },
  { label: 'Outro',     pct: 0.02, color: V.t3   },
];
const AGE = [
  { r: '13–17', p: 0.08 }, { r: '18–24', p: 0.27 }, { r: '25–34', p: 0.31 },
  { r: '35–44', p: 0.18 }, { r: '45–59', p: 0.11 }, { r: '60+', p: 0.05 },
];
const AGE_MAX = Math.max(...AGE.map(a => a.p));
const REGION = [
  { r: 'Sudeste',      p: 0.46 }, { r: 'Nordeste',     p: 0.21 },
  { r: 'Sul',          p: 0.19 }, { r: 'Norte',        p: 0.08 },
  { r: 'Centro-Oeste', p: 0.06 },
];

// gráfico: distribuição por sexo (barra empilhada)
const SexChart = () => (
  <ChartCard title="PÚBLICO" sub="Distribuição por sexo">
    <div style={{ display: 'flex', height: 16, borderRadius: 8, overflow: 'hidden', gap: 2 }}>
      {SEX.map(s => (
        <div key={s.label} style={{ width: `${s.pct * 100}%`, background: s.color, opacity: s.color === V.t3 ? 0.5 : 1 }} />
      ))}
    </div>
    <div style={{ display: 'flex', gap: 18, marginTop: 14 }}>
      {SEX.map(s => (
        <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <span style={{ width: 9, height: 9, borderRadius: 3, background: s.color, opacity: s.color === V.t3 ? 0.5 : 1 }} />
          <span style={{ fontSize: 11.5, color: V.t2 }}>{s.label}</span>
          <span style={{ fontSize: 12.5, fontWeight: 700, color: V.t1, fontFamily: TITLE, ...NUM }}>{Math.round(s.pct * 100)}%</span>
        </div>
      ))}
    </div>
  </ChartCard>
);

// gráfico: faixas etárias (histograma vertical)
const AgeChart = () => (
  <ChartCard title="PÚBLICO" sub="Faixas etárias">
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 9, height: 110 }}>
      {AGE.map(a => {
        const peak = a.p === AGE_MAX;
        return (
          <div key={a.r} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, height: '100%', justifyContent: 'flex-end' }}>
            <span style={{ fontSize: 9.5, fontWeight: 700, color: peak ? V.gold : V.t3, fontFamily: TITLE, ...NUM }}>{Math.round(a.p * 100)}%</span>
            <div style={{ width: '100%', height: `${(a.p / AGE_MAX) * 100}%`, borderRadius: '5px 5px 0 0', background: peak ? V.gold : V.cyan, opacity: peak ? 1 : 0.6 }} />
          </div>
        );
      })}
    </div>
    <div style={{ display: 'flex', gap: 9, marginTop: 8, paddingTop: 8, borderTop: `1px solid ${V.border}` }}>
      {AGE.map(a => (
        <div key={a.r} style={{ flex: 1, textAlign: 'center', fontSize: 9.5, fontWeight: 600, color: a.p === AGE_MAX ? V.gold : V.t3, ...NUM }}>{a.r}</div>
      ))}
    </div>
  </ChartCard>
);

// gráfico: distribuição territorial (barras horizontais por região)
const RegionChart = () => {
  const max = Math.max(...REGION.map(r => r.p));
  return (
    <ChartCard title="COBERTURA" sub="Distribuição territorial">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {REGION.map((r, i) => {
          const lead = i === 0;
          return (
            <div key={r.r} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ width: 86, fontSize: 12, color: lead ? V.t1 : V.t2, fontWeight: lead ? 600 : 500 }}>{r.r}</span>
              <div style={{ flex: 1, height: 8, borderRadius: 4, background: 'rgba(255,255,255,0.06)', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${(r.p / max) * 100}%`, borderRadius: 4, background: lead ? V.gold : V.cyan, opacity: lead ? 1 : 0.65 }} />
              </div>
              <span style={{ width: 34, textAlign: 'right', fontSize: 12.5, fontWeight: 700, color: lead ? V.gold : V.cyan, fontFamily: TITLE, ...NUM }}>{Math.round(r.p * 100)}%</span>
            </div>
          );
        })}
      </div>
    </ChartCard>
  );
};

const MetricCard = ({ icon, value, label, tint }) => (
  <div style={{
    flex: 1, background: V.card, border: `1px solid ${V.border}`, borderRadius: 16,
    padding: '14px 14px 13px',
  }}>
    <div style={{
      width: 34, height: 34, borderRadius: '50%', background: tint === V.gold ? V.goldDim : V.cyanDim,
      border: `1px solid ${tint === V.gold ? V.borderGd : V.borderCy}`,
      display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 11,
    }}>
      <V2Icon name={icon} size={17} color={tint} fill={1} />
    </div>
    <div style={{ fontFamily: TITLE, fontSize: 26, fontWeight: 700, color: tint, lineHeight: 1, ...NUM }}>{value}</div>
    <div style={{ fontSize: 11.5, color: V.t2, marginTop: 5 }}>{label}</div>
  </div>
);

const BARS = [
  { sigla: 'COR', h: 1.00, n: '12.4k' }, { sigla: 'FLA', h: 0.79, n: '9.8k' },
  { sigla: 'CAM', h: 0.58, n: '7.1k' },  { sigla: 'GRE', h: 0.48, n: '5.9k' },
  { sigla: 'CAP', h: 0.39, n: '4.8k' },  { sigla: 'BAH', h: 0.35, n: '4.3k' },
];

const StatsV2 = () => (
  <div style={v2FrameTall}>
    <V2Status />
    <div style={{ padding: '6px 20px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <span style={{ fontSize: 11, letterSpacing: 2, fontWeight: 600, color: V.t3 }}>ESTATÍSTICAS</span>
      <V2Icon name="ios_share" size={18} color={V.t2} />
    </div>
    <div style={{ padding: '10px 20px 0' }}>
      <div style={{ fontFamily: TITLE, fontSize: 25, fontWeight: 700, lineHeight: 1.1 }}>
        Brasil · <span style={{ color: V.cyan }}>abril</span>
      </div>
      <div style={{ fontSize: 12, color: V.t3, marginTop: 4, ...NUM }}>atualizado em 28/04/2026</div>
    </div>

    <div style={{ flex: 1, padding: '16px 20px 0', display: 'flex', flexDirection: 'column', gap: 12, overflow: 'hidden' }}>
      {/* metric grid 2×2 */}
      <div style={{ display: 'flex', gap: 10 }}>
        <MetricCard icon="groups"        value="1.24M" label="Torcedores"  tint={V.cyan} />
        <MetricCard icon="trending_up"   value="+18%"  label="vs. mês ant." tint={V.gold} />
      </div>
      <div style={{ display: 'flex', gap: 10 }}>
        <MetricCard icon="location_city" value="1.842" label="Municípios"  tint={V.cyan} />
        <MetricCard icon="shield"        value="27/27" label="Estados"     tint={V.cyan} />
      </div>

      {/* gráficos do dia: sexo · faixas etárias · território */}
      <SexChart />
      <AgeChart />
      <RegionChart />

      {/* bar chart card — Top 6 times */}
      <div style={{ background: V.card, border: `1px solid ${V.border}`, borderRadius: 16, padding: '14px 16px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div>
            <div style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: 1.2, color: V.t3 }}>TOP 6 TIMES</div>
            <div style={{ fontSize: 14, fontWeight: 600, color: V.t1, marginTop: 2 }}>Por território</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{ width: 8, height: 8, borderRadius: 2, background: V.gold }} />
            <span style={{ fontSize: 11, color: V.cyan }}>Líder</span>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, height: 120, borderBottom: `1px solid ${V.border}` }}>
          {BARS.map((b, i) => (
            <div key={b.sigla} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, height: '100%', justifyContent: 'flex-end' }}>
              <span style={{ fontSize: 9, fontWeight: 600, color: i === 0 ? V.gold : V.t3, ...NUM }}>{b.n}</span>
              <div style={{ width: '100%', height: `${b.h * 100}%`, borderRadius: '5px 5px 0 0', background: i === 0 ? V.gold : V.cyan, opacity: i === 0 ? 1 : 0.55 - i * 0.05 }} />
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
          {BARS.map((b, i) => (
            <div key={b.sigla} style={{ flex: 1, textAlign: 'center', fontSize: 10, fontWeight: 600, letterSpacing: 0.5, color: i === 0 ? V.gold : V.t3 }}>{b.sigla}</div>
          ))}
        </div>
      </div>
    </div>
    <div style={{ height: 16 }} />
    <V2Nav active="stats" />
  </div>
);

// ── 4. PERFIL ───────────────────────────────────────────────
const StatCardV2 = ({ value, label, gold }) => (
  <div style={{
    flex: 1, height: 78, borderRadius: 14,
    background: gold ? V.goldDim : V.cyanDim,
    border: `1px solid ${gold ? V.borderGd : V.borderCy}`,
    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3,
  }}>
    <div style={{ fontFamily: TITLE, fontSize: 24, fontWeight: 700, color: gold ? V.gold : V.cyan, ...NUM }}>{value}</div>
    <div style={{ fontSize: 10.5, color: V.t2, letterSpacing: 0.3 }}>{label}</div>
  </div>
);

const MenuRow = ({ icon, label, tint, value, badge, danger }) => (
  <div style={{
    display: 'flex', alignItems: 'center', gap: 14, height: 56, padding: '0 16px',
    borderRadius: 14, background: V.card, border: `1px solid ${V.border}`,
  }}>
    <V2Icon name={icon} size={19} color={danger ? V.t2 : tint} fill={tint === V.gold ? 1 : 0} />
    <span style={{ flex: 1, fontSize: 14.5, fontWeight: 500, color: danger ? V.t2 : V.t1 }}>{label}</span>
    {value && <span style={{ fontSize: 12.5, color: V.t3, ...NUM }}>{value}</span>}
    {badge && <span style={{
      minWidth: 20, height: 20, borderRadius: 10, padding: '0 6px', background: V.gold, color: '#1A1305',
      fontFamily: TITLE, fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', ...NUM,
    }}>{badge}</span>}
    {!danger && <V2Icon name="chevron_right" size={18} color={V.t3} />}
  </div>
);

const ProfileV2 = () => (
  <div style={v2Frame}>
    <V2Status />
    <div style={{ padding: '6px 20px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <span style={{ fontSize: 11, letterSpacing: 2, fontWeight: 600, color: V.t3 }}>PERFIL</span>
      <V2Icon name="settings" size={20} color={V.t2} />
    </div>

    {/* identity */}
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '16px 20px 0' }}>
      <div style={{
        width: 88, height: 88, borderRadius: '50%', background: V.cardHi,
        outline: `2px solid ${V.gold}`, outlineOffset: 2,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontFamily: TITLE, fontSize: 34, fontWeight: 700, color: V.gold,
      }}>L</div>
      <div style={{ fontFamily: TITLE, fontSize: 21, fontWeight: 700, marginTop: 13 }}>Luciano</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 4 }}>
        <V2Icon name="location_on" size={13} color={V.cyan} />
        <span style={{ fontSize: 12.5, color: V.cyan }}>São Paulo · SP</span>
      </div>
      <div style={{
        marginTop: 12, display: 'flex', alignItems: 'center', gap: 7, padding: '6px 14px',
        borderRadius: 11, background: V.goldDim, border: `1px solid ${V.borderGd}`,
      }}>
        <V2Icon name="emoji_events" size={14} color={V.gold} fill={1} />
        <span style={{ fontSize: 12, fontWeight: 600, color: V.gold }}>Torcedor #1.204</span>
      </div>
    </div>

    {/* stats trio */}
    <div style={{ display: 'flex', gap: 10, padding: '18px 20px 0' }}>
      <StatCardV2 value="3"   label="times" gold />
      <StatCardV2 value="127" label="dias ativo" />
      <StatCardV2 value="SP"  label="estado" />
    </div>

    {/* menu */}
    <div style={{ flex: 1, padding: '18px 20px 0', display: 'flex', flexDirection: 'column', gap: 10, overflow: 'hidden' }}>
      <MenuRow icon="emoji_events"  label="Meus times"        tint={V.gold} value="3 ativos" />
      <MenuRow icon="location_on"   label="Minha localização" tint={V.cyan} value="SP" />
      <MenuRow icon="notifications" label="Notificações"      tint={V.cyan} badge="2" />
      <MenuRow icon="bar_chart"     label="Estatísticas"      tint={V.cyan} />
    </div>
    <div style={{ height: 14 }} />
    <V2Nav active="perfil" />
  </div>
);

Object.assign(window, { MapV2, RankingV2, StatsV2, ProfileV2 });
