// Original line-and-shape artwork for the field carousel. Each piece fills a 300 x 400 card.
export type ArtName = "tech" | "health" | "retail" | "remote" | "hotel" | "sales";

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const f = (n: number) => n.toFixed(1); // fixed precision keeps server and client markup identical

function Tech() {
  // Dots spread evenly over a sphere, lit from the right.
  const dots = range(420).map((i) => {
    const y = 1 - (i / 419) * 2, r = Math.sqrt(1 - y * y), t = i * 2.39996;
    return { x: Math.cos(t) * r, y, z: Math.sin(t) * r };
  });
  return (
    <>
      <rect width="300" height="400" fill="#10152e" />
      <circle cx="150" cy="150" r="118" fill="#1b2450" />
      {dots.filter((d) => d.z > -0.25).map((d, i) => (
        <circle key={i} cx={f(150 + d.x * 108)} cy={f(150 + d.y * 108)} r={f(1 + (d.z + 0.3) * 1.7)} fill={d.x > 0.15 ? "#f5923e" : "#8fa6ff"} opacity={f(0.35 + (d.z + 0.25) * 0.5)} />
      ))}
    </>
  );
}

function Health() {
  return (
    <>
      <rect width="300" height="400" fill="#cfeae4" />
      <circle cx="150" cy="140" r="96" fill="#e9f7f3" />
      <path d="M126 72h48v44h44v48h-44v44h-48v-44H82v-48h44Z" fill="#1f8a78" />
      <path d="M0 142H92l14-30 22 62 20-84 20 74 12-22H300" fill="none" stroke="#fff" strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M0 300Q80 250 160 290T300 270V400H0Z" fill="#8fcdc0" />
    </>
  );
}

function Retail() {
  const goods = ["#e2574c", "#f5b942", "#2f8f6b", "#4b72d9", "#f08a5d"];
  return (
    <>
      <rect width="300" height="400" fill="#fde7cd" />
      <rect x="34" y="92" width="232" height="230" fill="#fffaf2" />
      {range(3).map((row) => (
        <g key={row}>
          <rect x="34" y={156 + row * 62} width="232" height="7" fill="#c98f55" />
          {range(8).map((i) => {
            const h = 24 + ((i * 7 + row * 11) % 20);
            return <rect key={i} x={44 + i * 27} y={156 + row * 62 - h} width="20" height={h} rx={(i + row) % 3 ? 2 : 9} fill={goods[(i + row * 2) % 5]} />;
          })}
        </g>
      ))}
      {range(7).map((i) => (
        <path key={i} d={`M${24 + i * 36} 48h36v38a18 18 0 0 1-36 0Z`} fill={i % 2 ? "#fff" : "#e8812b"} />
      ))}
      <rect x="20" y="40" width="260" height="10" rx="3" fill="#b85c12" />
      <path d="M0 322H300V400H0Z" fill="#e9c08f" />
    </>
  );
}

function Remote() {
  const pins = [[92, 108], [204, 92], [168, 190], [82, 186], [226, 164]];
  return (
    <>
      <rect width="300" height="400" fill="#dfe6fb" />
      <circle cx="150" cy="146" r="106" fill="#2c4bb5" />
      <g fill="none" stroke="#8fa9f3" strokeWidth="1.6">
        {[30, 66, 92].map((rx) => <ellipse key={rx} cx="150" cy="146" rx={rx} ry="106" />)}
        <path d="M150 40V252M44 146H256M58 96H242M58 196H242" />
      </g>
      <g fill="none" stroke="#ffc08a" strokeWidth="3" strokeDasharray="2 7" strokeLinecap="round">
        <path d="M92 108Q150 34 204 92M204 92Q256 120 226 164M92 108Q60 150 82 186M82 186Q130 236 168 190M168 190Q200 196 226 164" />
      </g>
      {pins.map(([x, y]) => (
        <g key={x}><circle cx={x} cy={y} r="11" fill="#fff" /><circle cx={x} cy={y} r="6" fill="#e8812b" /></g>
      ))}
    </>
  );
}

function Hotel() {
  const lit = new Set([1, 2, 5, 7, 8, 11, 12, 15, 18, 19]);
  return (
    <>
      <rect width="300" height="400" fill="#35265c" />
      <circle cx="226" cy="72" r="28" fill="#ffd98a" />
      {[[40, 50], [84, 96], [140, 38], [268, 128], [30, 150]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2" fill="#fff" />)}
      <rect x="78" y="104" width="144" height="230" fill="#8d6fc9" />
      <rect x="66" y="94" width="168" height="14" rx="3" fill="#b79be8" />
      {range(20).map((i) => (
        <rect key={i} x={94 + (i % 4) * 30} y={122 + Math.floor(i / 4) * 36} width="20" height="24" rx="10" fill={lit.has(i) ? "#ffd98a" : "#5b4391"} />
      ))}
      <path d="M0 318H300V400H0Z" fill="#241843" />
    </>
  );
}

function Sales() {
  return (
    <>
      <rect width="300" height="400" fill="#dcefd9" />
      {[46, 74, 66, 112, 148, 196].map((h, i) => (
        <rect key={i} x={30 + i * 42} y={290 - h} width="30" height={h} rx="5" fill={i === 5 ? "#e8812b" : "#5aa56b"} opacity={i === 5 ? 1 : 0.45 + i * 0.1} />
      ))}
      <path d="M36 214 84 184 126 194 172 138 212 104 258 54" fill="none" stroke="#141a35" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M230 50 262 48 262 80" fill="none" stroke="#141a35" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M0 290H300V400H0Z" fill="#9ccca0" />
    </>
  );
}

const ART = { tech: Tech, health: Health, retail: Retail, remote: Remote, hotel: Hotel, sales: Sales };

export default function FieldArt({ name }: { name: ArtName }) {
  const Art = ART[name];
  return (
    <svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
      <Art />
    </svg>
  );
}
