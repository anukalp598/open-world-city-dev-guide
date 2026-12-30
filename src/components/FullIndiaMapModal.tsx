import { X, Navigation } from 'lucide-react';
import {
  INDIA_CITIES,
  INDIA_HIGHWAYS,
  INDIA_OUTLINE,
  INDIA_WORLD_BOUNDS,
  SRI_LANKA_OUTLINE,
} from '../engine/indiaMapData';

interface FullIndiaMapModalProps {
  playerX: number;
  playerZ: number;
  missionX: number | null;
  missionZ: number | null;
  onFastTravel: (x: number, z: number, cityName: string) => void;
  onClose: () => void;
}

const SVG_W = 520;
const SVG_H = 560;

function toSvgX(wx: number): number {
  return ((wx - INDIA_WORLD_BOUNDS.minX) / (INDIA_WORLD_BOUNDS.maxX - INDIA_WORLD_BOUNDS.minX)) * SVG_W;
}

function toSvgY(wz: number): number {
  return ((wz - INDIA_WORLD_BOUNDS.minZ) / (INDIA_WORLD_BOUNDS.maxZ - INDIA_WORLD_BOUNDS.minZ)) * SVG_H;
}

function polyPath(poly: [number, number][]): string {
  return poly.map(([x, z]) => `${toSvgX(x).toFixed(1)},${toSvgY(z).toFixed(1)}`).join(' ');
}

export function FullIndiaMapModal({
  playerX,
  playerZ,
  missionX,
  missionZ,
  onFastTravel,
  onClose,
}: FullIndiaMapModalProps) {
  return (
    <div
      className="absolute inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(9, 13, 19, 0.86)' }}
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-white/15 bg-[#121923] shadow-2xl md:flex-row">
        {/* Interactive SVG Map of India */}
        <div className="relative flex flex-1 items-center justify-center bg-[#0d2233] p-4 min-h-[300px]">
          <svg
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            className="h-full max-h-[76vh] w-full select-none"
            aria-label="Full map of India"
          >
            {/* Ocean labels */}
            <text x="68" y="340" fill="#64a4c4" fontSize="13" fontWeight="600" opacity="0.65">
              ARABIAN SEA
            </text>
            <text x="360" y="340" fill="#64a4c4" fontSize="13" fontWeight="600" opacity="0.65">
              BAY OF BENGAL
            </text>
            <text x="200" y="542" fill="#64a4c4" fontSize="12" fontWeight="600" opacity="0.65">
              INDIAN OCEAN
            </text>

            {/* India mainland + Sri Lanka */}
            <polygon
              points={polyPath(INDIA_OUTLINE)}
              fill="#3e5938"
              stroke="#9eb58f"
              strokeWidth="2.5"
            />
            <polygon
              points={polyPath(SRI_LANKA_OUTLINE)}
              fill="#3e5938"
              stroke="#9eb58f"
              strokeWidth="1.8"
            />

            {/* Golden Quadrilateral Highway lines */}
            {INDIA_HIGHWAYS.map((hwy, idx) => (
              <line
                key={idx}
                x1={toSvgX(hwy.from[0])}
                y1={toSvgY(hwy.from[1])}
                x2={toSvgX(hwy.to[0])}
                y2={toSvgY(hwy.to[1])}
                stroke="#f59e0b"
                strokeWidth="2.6"
                strokeOpacity="0.72"
                strokeDasharray="6 4"
              />
            ))}

            {/* Mission Target Ring */}
            {missionX !== null && missionZ !== null && (
              <circle
                cx={toSvgX(missionX)}
                cy={toSvgY(missionZ)}
                r="14"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="3"
              />
            )}

            {/* City / Landmark Pins (click to fast travel!) */}
            {INDIA_CITIES.map((city) => (
              <g
                key={city.id}
                onClick={() => onFastTravel(city.spawnX, city.spawnZ, city.name)}
                className="cursor-pointer"
              >
                <circle
                  cx={toSvgX(city.x)}
                  cy={toSvgY(city.z)}
                  r="7"
                  fill={city.color}
                  stroke="#0f172a"
                  strokeWidth="2"
                />
                <text
                  x={toSvgX(city.x) + 10}
                  y={toSvgY(city.z) + 4}
                  fill="#f8fafc"
                  fontSize="12"
                  fontWeight="600"
                >
                  {city.name}
                </text>
              </g>
            ))}

            {/* Live Player Position Marker */}
            <g transform={`translate(${toSvgX(playerX)}, ${toSvgY(playerZ)})`}>
              <circle r="8" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />
              <circle r="3" fill="#ef4444" />
            </g>
          </svg>
        </div>

        {/* Side panel: Fast Travel Cities List */}
        <div className="flex w-full flex-col border-t border-white/10 bg-[#151c26] p-5 md:w-72 md:border-t-0 md:border-l">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#f1f5f9]">Map of India</h2>
              <p className="text-xs text-[#9aa6b5]">Click any city to fast travel</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close map"
              className="rounded-lg border border-white/15 p-1.5 text-[#cbd5e1] hover:bg-white/10 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 flex-1 space-y-1.5 overflow-y-auto pr-1">
            {INDIA_CITIES.map((city) => (
              <button
                key={city.id}
                type="button"
                onClick={() => onFastTravel(city.spawnX, city.spawnZ, city.name)}
                className="flex w-full items-center justify-between rounded-lg border border-white/8 bg-white/[0.03] px-3 py-2 text-left hover:border-[#d97706]/60 hover:bg-[#d97706]/12 transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#f1f5f9] truncate">{city.name}</p>
                  <p className="text-[11px] text-[#9aa6b5] truncate">{city.subtitle}</p>
                </div>
                <Navigation className="h-3.5 w-3.5 shrink-0 text-[#f59e0b]" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
