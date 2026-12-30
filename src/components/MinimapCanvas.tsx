import { useEffect, useRef } from 'react';
import type { MinimapSnapshot } from '../engine/thirdPersonEngine';
import {
  INDIA_CITIES,
  INDIA_HIGHWAYS,
  INDIA_OUTLINE,
  INDIA_WORLD_BOUNDS,
  SRI_LANKA_OUTLINE,
} from '../engine/indiaMapData';

interface MinimapCanvasProps {
  data: MinimapSnapshot;
  onClick?: () => void;
}

/**
 * Interactive mini India radar map showing real coastline, highways, cities,
 * player heading, sedan marker, and active mission beacon.
 * Clicking opens the Full India Map with Fast Travel.
 */
export function MinimapCanvas({ data, onClick }: MinimapCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 132;
    const h = 144;
    const spanX = INDIA_WORLD_BOUNDS.maxX - INDIA_WORLD_BOUNDS.minX;
    const spanZ = INDIA_WORLD_BOUNDS.maxZ - INDIA_WORLD_BOUNDS.minZ;
    const tx = (wx: number) => ((wx - INDIA_WORLD_BOUNDS.minX) / spanX) * w;
    const tz = (wz: number) => ((wz - INDIA_WORLD_BOUNDS.minZ) / spanZ) * h;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0e2436'; // ocean
    ctx.fillRect(0, 0, w, h);

    // Draw India mainland & Sri Lanka silhouettes
    const drawPoly = (poly: [number, number][]) => {
      ctx.beginPath();
      poly.forEach(([x, z], i) => {
        if (i === 0) ctx.moveTo(tx(x), tz(z));
        else ctx.lineTo(tx(x), tz(z));
      });
      ctx.closePath();
      ctx.fillStyle = '#3b5636';
      ctx.fill();
      ctx.strokeStyle = '#9bb38c';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    };
    drawPoly(INDIA_OUTLINE);
    drawPoly(SRI_LANKA_OUTLINE);

    // Golden Quadrilateral highways
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
    ctx.lineWidth = 1.1;
    for (const hw of INDIA_HIGHWAYS) {
      ctx.beginPath();
      ctx.moveTo(tx(hw.from[0]), tz(hw.from[1]));
      ctx.lineTo(tx(hw.to[0]), tz(hw.to[1]));
      ctx.stroke();
    }

    // Major city pins
    for (const c of INDIA_CITIES) {
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.arc(tx(c.x), tz(c.z), 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mission beacon ring
    if (data.missionX !== null && data.missionZ !== null) {
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(tx(data.missionX), tz(data.missionZ), 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Police cruisers (flashing red/blue when actively chasing)
    for (const p of data.police) {
      ctx.fillStyle = p.chasing ? '#ef4444' : '#3b82f6';
      ctx.fillRect(tx(p.x) - 1.8, tz(p.z) - 1.8, 3.6, 3.6);
      if (p.chasing) {
        ctx.fillStyle = '#3b82f6';
        ctx.fillRect(tx(p.x), tz(p.z) - 1.8, 1.8, 3.6);
      }
    }

    // Car dot
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(tx(data.carX) - 1.8, tz(data.carZ) - 1.8, 3.6, 3.6);

    // Player live marker
    const px = tx(data.playerX);
    const pz = tz(data.playerZ);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, pz, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(px, pz, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);
  }, [data]);

  return (
    <button
      type="button"
      onClick={onClick}
      title="Open full Map of India (M)"
      className="group relative block rounded-lg overflow-hidden shadow-xl cursor-pointer hover:ring-2 hover:ring-[#f59e0b] transition-all"
    >
      <canvas ref={canvasRef} width={132} height={144} className="block h-36 w-[132px]" />
    </button>
  );
}
