import React from 'react';
import { ToolId } from '../sim/types';

interface ToolCardThumbProps {
  toolId: ToolId;
  roadElevation?: 0 | 1 | 2;
}

export const ToolCardThumb: React.FC<ToolCardThumbProps> = ({ toolId, roadElevation = 0 }) => {
  switch (toolId) {
    case 'road':
      if (roadElevation === 2) {
        return (
          <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
            <rect x="18" y="21" width="5" height="17" fill="#94a3b8" />
            <rect x="42" y="12" width="5" height="17" fill="#64748b" />
            <polygon points="6,20 44,4 58,11 20,27" fill="#334155" stroke="#38bdf8" strokeWidth="1.5" />
            <polygon points="6,20 20,27 20,31 6,24" fill="#94a3b8" />
            <polygon points="20,27 58,11 58,15 20,31" fill="#64748b" />
            <line x1="15" y1="22.5" x2="49" y2="8" stroke="#facc15" strokeWidth="1.8" strokeDasharray="4 3" />
          </svg>
        );
      }
      if (roadElevation === 1) {
        return (
          <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
            <polygon points="6,31 44,9 58,15 20,37" fill="#334155" stroke="#38bdf8" strokeWidth="1.5" />
            <polygon points="20,37 58,15 58,25 20,39" fill="#64748b" />
            <line x1="15" y1="33" x2="49" y2="13" stroke="#facc15" strokeWidth="1.8" strokeDasharray="4 3" />
          </svg>
        );
      }
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="6,26 42,8 58,16 22,34" fill="#334155" stroke="#64748b" strokeWidth="1.5" />
          <polygon points="6,26 22,34 22,38 6,30" fill="#1e293b" />
          <polygon points="22,34 58,16 58,20 22,38" fill="#0f172a" />
          <line x1="16" y1="29" x2="48" y2="13" stroke="#facc15" strokeWidth="1.8" strokeDasharray="4 3" />
          <line x1="9" y1="24.5" x2="41" y2="8.5" stroke="#94a3b8" strokeWidth="1" />
          <line x1="19" y1="32.5" x2="55" y2="14.5" stroke="#94a3b8" strokeWidth="1" />
        </svg>
      );
    case 'rail_track':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="6,26 42,8 58,16 22,34" fill="#57534e" stroke="#78716c" strokeWidth="1.2" />
          <line x1="14" y1="22" x2="26" y2="28" stroke="#451a03" strokeWidth="2.5" />
          <line x1="24" y1="17" x2="36" y2="23" stroke="#451a03" strokeWidth="2.5" />
          <line x1="34" y1="12" x2="46" y2="18" stroke="#451a03" strokeWidth="2.5" />
          <line x1="10" y1="24.5" x2="44" y2="8" stroke="#e2e8f0" strokeWidth="1.6" />
          <line x1="19" y1="31.5" x2="53" y2="15" stroke="#e2e8f0" strokeWidth="1.6" />
        </svg>
      );
    case 'train_station':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="8,28 32,17 56,28 32,39" fill="#475569" />
          <rect x="16" y="14" width="24" height="12" rx="1.5" fill="#e2e8f0" stroke="#0284c7" strokeWidth="1.3" />
          <polygon points="14,14 28,7 42,14" fill="#0369a1" />
          <rect x="26" y="26" width="24" height="6" rx="1.5" fill="#38bdf8" stroke="#f8fafc" strokeWidth="1" />
          <line x1="14" y1="33" x2="52" y2="33" stroke="#cbd5e1" strokeWidth="2" />
        </svg>
      );
    case 'parking_lot':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="8,27 32,16 56,27 32,38" fill="#334155" stroke="#64748b" strokeWidth="1.2" />
          <line x1="20" y1="22" x2="26" y2="25" stroke="#f8fafc" strokeWidth="1.2" />
          <line x1="27" y1="19" x2="33" y2="22" stroke="#f8fafc" strokeWidth="1.2" />
          <line x1="34" y1="29" x2="40" y2="32" stroke="#f8fafc" strokeWidth="1.2" />
          <rect x="21" y="21" width="6" height="4" rx="1" fill="#38bdf8" />
          <rect x="31" y="26" width="6" height="4" rx="1" fill="#facc15" />
          <circle cx="43" cy="23" r="4" fill="#0284c7" stroke="#f8fafc" strokeWidth="1" />
          <text x="43" y="25.5" textAnchor="middle" fill="#ffffff" fontSize="6.5" fontWeight="800">P</text>
        </svg>
      );
    case 'parking_plaza':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="10,27 32,17 54,27 32,37" fill="#334155" />
          <rect x="18" y="13" width="28" height="17" rx="1.5" fill="#64748b" stroke="#94a3b8" strokeWidth="1.2" />
          <line x1="20" y1="19" x2="44" y2="19" stroke="#1e293b" strokeWidth="2" />
          <line x1="20" y1="25" x2="44" y2="25" stroke="#1e293b" strokeWidth="2" />
          <text x="32" y="18" textAnchor="middle" fill="#38bdf8" fontSize="9" fontWeight="800">P</text>
        </svg>
      );
    case 'water_pipe':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="8,24 44,8 56,14 20,30" fill="#1e293b" opacity="0.45" stroke="#64748b" strokeWidth="1" />
          <line x1="12" y1="28" x2="50" y2="11" stroke="#38bdf8" strokeWidth="5" strokeLinecap="round" />
          <line x1="26" y1="22" x2="42" y2="31" stroke="#0284c7" strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="26" cy="22" r="3.5" fill="#bae6fd" />
        </svg>
      );
    case 'power_cable':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="8,24 44,8 56,14 20,30" fill="#1e293b" opacity="0.45" stroke="#64748b" strokeWidth="1" />
          <line x1="12" y1="28" x2="50" y2="11" stroke="#facc15" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="28" y1="21" x2="44" y2="30" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" />
          <polygon points="31,7 26,17 31,17 28,26 37,14 32,14" fill="#fef08a" />
        </svg>
      );
    case 'zone_residential':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="10,24 32,14 54,24 32,34" fill="#16a34a" opacity="0.35" stroke="#4ade80" strokeWidth="1.5" />
          <polygon points="22,22 32,17 42,22 32,27" fill="#cbd5e1" />
          <polygon points="22,22 32,27 32,33 22,28" fill="#e2c9a8" />
          <polygon points="32,27 42,22 42,28 32,33" fill="#c2a382" />
          <polygon points="20,21 32,12 44,21 32,25" fill="#b45309" />
        </svg>
      );
    case 'zone_commercial':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="10,26 32,16 54,26 32,36" fill="#0284c7" opacity="0.35" stroke="#38bdf8" strokeWidth="1.5" />
          <polygon points="22,16 32,11 42,16 32,21" fill="#7dd3fc" />
          <polygon points="22,16 32,21 32,33 22,28" fill="#1e40af" />
          <polygon points="32,21 42,16 42,28 32,33" fill="#1d4ed8" />
          <line x1="25" y1="20" x2="29" y2="22" stroke="#bae6fd" strokeWidth="1.4" />
          <line x1="25" y1="24" x2="29" y2="26" stroke="#bae6fd" strokeWidth="1.4" />
          <line x1="35" y1="22" x2="39" y2="20" stroke="#bae6fd" strokeWidth="1.4" />
        </svg>
      );
    case 'zone_industrial':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="10,26 32,16 54,26 32,36" fill="#ca8a04" opacity="0.35" stroke="#facc15" strokeWidth="1.5" />
          <polygon points="18,22 32,15 44,21 30,28" fill="#94a3b8" />
          <polygon points="18,22 30,28 30,34 18,28" fill="#b45309" />
          <polygon points="30,28 44,21 44,27 30,34" fill="#92400e" />
          <rect x="35" y="9" width="4" height="12" fill="#475569" />
          <circle cx="38" cy="7" r="2.2" fill="#e2e8f0" opacity="0.8" />
        </svg>
      );
    case 'dezone':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="12,24 32,14 52,24 32,34" fill="#334155" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="3 2" />
          <line x1="24" y1="19" x2="40" y2="29" stroke="#f87171" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="40" y1="19" x2="24" y2="29" stroke="#f87171" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'wind_turbine':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <ellipse cx="32" cy="34" rx="14" ry="5" fill="#166534" opacity="0.55" />
          <rect x="30.5" y="15" width="3" height="19" fill="#e2e8f0" />
          <line x1="32" y1="16" x2="32" y2="4" stroke="#f8fafc" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="32" y1="16" x2="21" y2="22" stroke="#f8fafc" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="32" y1="16" x2="43" y2="22" stroke="#f8fafc" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="32" cy="16" r="2.2" fill="#38bdf8" />
        </svg>
      );
    case 'geothermal_plant':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="8,28 32,18 56,28 32,38" fill="#475569" />
          <polygon points="20,28 24,14 31,14 34,28" fill="#cbd5e1" stroke="#38bdf8" strokeWidth="1" />
          <rect x="36" y="20" width="12" height="10" fill="#0284c7" stroke="#f97316" strokeWidth="1" />
          <circle cx="27" cy="9" r="3" fill="#e0f2fe" opacity="0.85" />
          <circle cx="31" cy="6" r="2.2" fill="#f8fafc" opacity="0.7" />
        </svg>
      );
    case 'coal_plant':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="12,28 32,19 52,28 32,37" fill="#475569" />
          <polygon points="16,22 28,17 40,23 28,28" fill="#64748b" />
          <polygon points="16,22 28,28 28,34 16,28" fill="#334155" />
          <polygon points="28,28 40,23 40,29 28,34" fill="#1e293b" />
          <rect x="37" y="10" width="5" height="15" fill="#78350f" />
          <rect x="44" y="12" width="4" height="13" fill="#475569" />
          <circle cx="40" cy="7" r="2.5" fill="#cbd5e1" opacity="0.85" />
        </svg>
      );
    case 'water_tower':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <ellipse cx="32" cy="34" rx="13" ry="5" fill="#1e293b" opacity="0.6" />
          <line x1="25" y1="33" x2="29" y2="18" stroke="#94a3b8" strokeWidth="2" />
          <line x1="39" y1="33" x2="35" y2="18" stroke="#94a3b8" strokeWidth="2" />
          <rect x="24" y="10" width="16" height="10" rx="2" fill="#38bdf8" stroke="#bae6fd" strokeWidth="1.2" />
          <polygon points="23,10 32,5 41,10" fill="#0284c7" />
        </svg>
      );
    case 'park_small':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="10,26 32,16 54,26 32,36" fill="#22c55e" stroke="#86efac" strokeWidth="1.3" />
          <circle cx="24" cy="21" r="5" fill="#15803d" />
          <circle cx="38" cy="19" r="5.5" fill="#166534" />
          <circle cx="31" cy="25" r="4.5" fill="#16a34a" />
          <rect x="28" y="29" width="8" height="2" fill="#92400e" />
        </svg>
      );
    case 'fountain_plaza':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="10,26 32,16 54,26 32,36" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="1.3" />
          <ellipse cx="32" cy="26" rx="11" ry="5.5" fill="#0ea5e9" stroke="#e2e8f0" strokeWidth="1.5" />
          <line x1="32" y1="25" x2="32" y2="13" stroke="#bae6fd" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="32" cy="13" r="3" fill="#e0f2fe" opacity="0.85" />
        </svg>
      );
    case 'botanical_garden':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="10,28 32,18 54,28 32,38" fill="#15803d" opacity="0.65" />
          <path d="M18,28 A14,15 0 0,1 46,28 Z" fill="#a7f3d0" opacity="0.72" stroke="#ecfdf5" strokeWidth="1.5" />
          <circle cx="30" cy="23" r="4.5" fill="#16a34a" />
          <circle cx="37" cy="25" r="3.5" fill="#22c55e" />
        </svg>
      );
    case 'stadium':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <ellipse cx="32" cy="24" rx="20" ry="11" fill="#cbd5e1" stroke="#38bdf8" strokeWidth="1.6" />
          <ellipse cx="32" cy="24" rx="13" ry="6.5" fill="#16a34a" />
          <line x1="32" y1="18" x2="32" y2="30" stroke="#f8fafc" strokeWidth="1" />
          <circle cx="32" cy="24" r="2.2" fill="none" stroke="#f8fafc" strokeWidth="1" />
        </svg>
      );
    case 'ferris_wheel':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <line x1="25" y1="36" x2="32" y2="20" stroke="#cbd5e1" strokeWidth="2" />
          <line x1="39" y1="36" x2="32" y2="20" stroke="#cbd5e1" strokeWidth="2" />
          <circle cx="32" cy="19" r="12" fill="none" stroke="#f43f5e" strokeWidth="2" />
          <circle cx="32" cy="19" r="2.2" fill="#facc15" />
          <circle cx="32" cy="7" r="2" fill="#38bdf8" />
          <circle cx="44" cy="19" r="2" fill="#4ade80" />
          <circle cx="20" cy="19" r="2" fill="#facc15" />
          <circle cx="32" cy="31" r="2" fill="#c084fc" />
        </svg>
      );
    case 'clock_tower':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="14,32 32,24 50,32 32,40" fill="#cbd5e1" />
          <rect x="27" y="13" width="10" height="20" fill="#b45309" stroke="#f59e0b" strokeWidth="1" />
          <polygon points="26,13 32,4 38,13" fill="#0f172a" />
          <circle cx="32" cy="19" r="3.2" fill="#fef3c7" stroke="#78350f" strokeWidth="0.9" />
          <line x1="32" y1="19" x2="32" y2="16.8" stroke="#0f172a" strokeWidth="1" />
          <line x1="32" y1="19" x2="34" y2="19" stroke="#0f172a" strokeWidth="1" />
        </svg>
      );
    case 'merry_go_round':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <ellipse cx="32" cy="33" rx="16" ry="6" fill="#f59e0b" stroke="#fde68a" strokeWidth="1.2" />
          <polygon points="14,20 32,8 50,20" fill="#dc2626" stroke="#fde047" strokeWidth="1.4" />
          <line x1="22" y1="20" x2="22" y2="33" stroke="#fef08a" strokeWidth="1.4" />
          <line x1="32" y1="20" x2="32" y2="33" stroke="#fef08a" strokeWidth="1.8" />
          <line x1="42" y1="20" x2="42" y2="33" stroke="#fef08a" strokeWidth="1.4" />
          <circle cx="22" cy="27" r="2.2" fill="#38bdf8" />
          <circle cx="42" cy="26" r="2.2" fill="#f472b6" />
        </svg>
      );
    case 'sky_tower':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="26,38 32,8 38,38" fill="#cbd5e1" stroke="#38bdf8" strokeWidth="1.2" />
          <ellipse cx="32" cy="18" rx="10" ry="3.5" fill="#0ea5e9" stroke="#e0f2fe" strokeWidth="1.4" />
          <line x1="32" y1="2" x2="32" y2="10" stroke="#f8fafc" strokeWidth="1.6" />
          <circle cx="32" cy="3" r="2" fill="#ef4444" />
        </svg>
      );
    case 'opera_house':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="10,33 32,26 54,33 32,39" fill="#94a3b8" />
          <path d="M18,30 Q24,10 34,28 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
          <path d="M27,29 Q35,6 45,27 Z" fill="#e2e8f0" stroke="#38bdf8" strokeWidth="1" />
          <path d="M36,30 Q43,14 49,29 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
        </svg>
      );
    case 'dome_pavilion':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <ellipse cx="32" cy="31" rx="17" ry="6" fill="#cbd5e1" />
          <path d="M18,30 A14,15 0 0,1 46,30 Z" fill="#38bdf8" opacity="0.72" stroke="#fde047" strokeWidth="1.5" />
          <line x1="32" y1="11" x2="32" y2="16" stroke="#fbbf24" strokeWidth="2" />
        </svg>
      );
    case 'solar_plant':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="8,28 32,18 56,28 32,38" fill="#64748b" />
          <polygon points="16,22 28,15 36,19 24,26" fill="#1d4ed8" stroke="#93c5fd" strokeWidth="1" />
          <polygon points="28,28 40,21 48,25 36,32" fill="#1e3a8a" stroke="#93c5fd" strokeWidth="1" />
          <line x1="20" y1="20" x2="29" y2="24" stroke="#bae6fd" strokeWidth="0.9" />
          <line x1="32" y1="26" x2="41" y2="30" stroke="#bae6fd" strokeWidth="0.9" />
        </svg>
      );
    case 'recycling_center':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="10,27 32,18 54,27 32,36" fill="#94a3b8" />
          <polygon points="15,19 32,12 46,18 29,25" fill="#15803d" stroke="#86efac" strokeWidth="1" />
          <polygon points="15,19 29,25 29,31 15,25" fill="#64748b" />
          <circle cx="38" cy="27" r="3" fill="#38bdf8" />
          <circle cx="44" cy="24" r="3" fill="#facc15" />
        </svg>
      );
    case 'sewage_plant':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="8,28 32,18 56,28 32,38" fill="#64748b" />
          <ellipse cx="24" cy="25" rx="9" ry="5" fill="#0ea5e9" stroke="#e2e8f0" strokeWidth="1.4" />
          <ellipse cx="40" cy="23" rx="7" ry="4" fill="#10b981" stroke="#cbd5e1" strokeWidth="1.2" />
          <rect x="28" y="28" width="14" height="7" fill="#f8fafc" stroke="#38bdf8" strokeWidth="1" />
        </svg>
      );
    case 'garbage_dump':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="8,28 32,18 56,28 32,38" fill="#475569" />
          <rect x="16" y="18" width="22" height="12" fill="#94a3b8" stroke="#f97316" strokeWidth="1.2" />
          <rect x="40" y="9" width="5" height="19" fill="#334155" />
          <circle cx="42" cy="7" r="3" fill="#cbd5e1" opacity="0.65" />
          <rect x="19" y="26" width="7" height="5" fill="#ef4444" />
          <rect x="28" y="26" width="7" height="5" fill="#facc15" />
        </svg>
      );
    case 'school':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="8,27 32,17 56,27 32,37" fill="#4ade80" opacity="0.45" stroke="#86efac" strokeWidth="1" />
          <rect x="18" y="18" width="28" height="11" fill="#c2410c" />
          <rect x="28" y="10" width="8" height="12" fill="#f8fafc" />
          <polygon points="27,10 32,4 37,10" fill="#dc2626" />
          <circle cx="32" cy="14" r="2" fill="#facc15" />
        </svg>
      );
    case 'university':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="8,29 32,19 56,29 32,39" fill="#94a3b8" />
          <rect x="15" y="15" width="34" height="14" fill="#1e3a8a" stroke="#93c5fd" strokeWidth="1" />
          <polygon points="22,15 32,7 42,15" fill="#f8fafc" />
          <circle cx="32" cy="12" r="2.2" fill="#facc15" />
        </svg>
      );
    case 'library':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="10,29 32,19 54,29 32,39" fill="#cbd5e1" />
          <rect x="18" y="16" width="28" height="14" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1" />
          <polygon points="16,16 32,8 48,16" fill="#0369a1" />
          <line x1="23" y1="18" x2="23" y2="28" stroke="#64748b" strokeWidth="2" />
          <line x1="32" y1="18" x2="32" y2="28" stroke="#64748b" strokeWidth="2" />
          <line x1="41" y1="18" x2="41" y2="28" stroke="#64748b" strokeWidth="2" />
        </svg>
      );
    case 'hospital':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="12,26 32,17 52,26 32,35" fill="#94a3b8" />
          <rect x="19" y="13" width="26" height="16" rx="1.5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
          <rect x="29" y="16" width="6" height="2" fill="#ef4444" />
          <rect x="31" y="14" width="2" height="6" fill="#ef4444" />
          <circle cx="40" cy="15" r="3" fill="#334155" />
        </svg>
      );
    case 'bus_depot':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="8,27 32,17 56,27 32,37" fill="#334155" />
          <rect x="16" y="15" width="24" height="10" rx="1.5" fill="#0d9488" stroke="#5eead4" strokeWidth="1" />
          <rect x="24" y="23" width="18" height="8" rx="1.5" fill="#14b8a6" stroke="#f8fafc" strokeWidth="1" />
          <circle cx="28" cy="31" r="2" fill="#0f172a" />
          <circle cx="38" cy="31" r="2" fill="#0f172a" />
        </svg>
      );
    case 'police_station':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="14,22 32,13 50,22 32,31" fill="#1d4ed8" />
          <polygon points="14,22 32,31 32,37 14,28" fill="#1e3a8a" />
          <polygon points="32,31 50,22 50,28 32,37" fill="#172554" />
          <circle cx="32" cy="18" r="2.6" fill="#60a5fa" />
        </svg>
      );
    case 'fire_station':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="14,22 32,13 50,22 32,31" fill="#dc2626" />
          <polygon points="14,22 32,31 32,37 14,28" fill="#b91c1c" />
          <polygon points="32,31 50,22 50,28 32,37" fill="#7f1d1d" />
          <rect x="20" y="25" width="5" height="6" fill="#f8fafc" />
          <rect x="38" y="25" width="5" height="6" fill="#f8fafc" />
        </svg>
      );
    case 'city_hall':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="8,30 32,20 56,30 32,40" fill="#cbd5e1" />
          <rect x="16" y="18" width="32" height="12" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1" />
          <path d="M24,18 A8,9 0 0,1 40,18 Z" fill="#f59e0b" />
          <line x1="32" y1="9" x2="32" y2="4" stroke="#fef08a" strokeWidth="1.6" />
        </svg>
      );
    case 'terrain_raise':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <path d="M8,32 Q22,30 32,14 Q42,30 56,32 Z" fill="#22c55e" stroke="#86efac" strokeWidth="1.4" />
          <path d="M32,6 L27,13 L30,13 L30,20 L34,20 L34,13 L37,13 Z" fill="#fef08a" />
        </svg>
      );
    case 'terrain_lower':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <path d="M8,18 L20,18 Q32,35 44,18 L56,18 L56,34 L8,34 Z" fill="#0284c7" opacity="0.7" />
          <path d="M8,18 L20,18 Q32,35 44,18 L56,18" fill="none" stroke="#38bdf8" strokeWidth="1.8" />
          <path d="M32,24 L27,17 L30,17 L30,10 L34,10 L34,17 L37,17 Z" fill="#bae6fd" />
        </svg>
      );
    case 'terrain_level':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="10,25 32,17 54,25 32,33" fill="#4ade80" opacity="0.45" stroke="#facc15" strokeWidth="1.6" />
          <line x1="16" y1="15" x2="48" y2="15" stroke="#fef08a" strokeWidth="2.2" />
        </svg>
      );
    case 'plant_tree':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <ellipse cx="32" cy="34" rx="14" ry="5" fill="#166534" opacity="0.55" />
          <rect x="23" y="25" width="3" height="8" fill="#78350f" />
          <polygon points="24.5,11 16,27 33,27" fill="#22c55e" />
          <rect x="37" y="24" width="3" height="9" fill="#78350f" />
          <polygon points="38.5,8 29,26 48,26" fill="#16a34a" />
        </svg>
      );
    case 'flower_garden':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="10,26 32,16 54,26 32,36" fill="#22c55e" stroke="#86efac" strokeWidth="1.2" />
          <circle cx="24" cy="24" r="3.2" fill="#f43f5e" />
          <circle cx="32" cy="22" r="3.2" fill="#facc15" />
          <circle cx="40" cy="25" r="3.2" fill="#c084fc" />
          <circle cx="31" cy="29" r="3" fill="#fb7185" />
        </svg>
      );
    case 'expand_area':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <rect x="14" y="8" width="16" height="12" fill="#1e293b" stroke="#64748b" strokeWidth="1.2" />
          <rect x="34" y="8" width="16" height="12" fill="#10b981" opacity="0.55" stroke="#34d399" strokeWidth="1.6" />
          <rect x="14" y="24" width="16" height="12" fill="#0284c7" opacity="0.45" stroke="#38bdf8" strokeWidth="1.2" />
          <rect x="34" y="24" width="16" height="12" fill="#1e293b" stroke="#64748b" strokeWidth="1.2" />
        </svg>
      );
    case 'bulldoze':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <rect x="22" y="18" width="18" height="11" rx="2" fill="#f59e0b" />
          <rect x="27" y="12" width="10" height="7" rx="1" fill="#fbbf24" />
          <rect x="20" y="28" width="22" height="5" rx="2" fill="#334155" />
          <polygon points="14,23 21,21 21,33 13,31" fill="#cbd5e1" />
        </svg>
      );
    case 'merge':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <rect x="8" y="15" width="16" height="20" rx="1.5" fill="#0284c7" stroke="#7dd3fc" strokeWidth="1.2" />
          <rect x="40" y="15" width="16" height="20" rx="1.5" fill="#0284c7" stroke="#7dd3fc" strokeWidth="1.2" />
          <path d="M26 24 H38 M34 20 L38 24 L34 28 M30 20 L26 24 L30 28" stroke="#facc15" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'campaign_stage':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <rect x="12" y="26" width="40" height="10" rx="1.5" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.2" />
          <rect x="16" y="12" width="32" height="13" rx="1.5" fill="#dc2626" stroke="#fde047" strokeWidth="1.2" />
          <circle cx="32" cy="18" r="3" fill="#fef08a" />
          <path d="M22 36 L26 26 M42 36 L38 26" stroke="#94a3b8" strokeWidth="1.5" />
        </svg>
      );
    case 'canal_dig':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="6,24 42,8 58,16 22,32" fill="#475569" stroke="#cbd5e1" strokeWidth="1.2" />
          <polygon points="10,24 42,10 54,16 22,30" fill="#0284c7" stroke="#7dd3fc" strokeWidth="1" />
          <path d="M18 23 Q28 18 38 15" stroke="#bae6fd" strokeWidth="1.4" fill="none" />
        </svg>
      );
    case 'promenade':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="8,28 36,16 56,26 28,38" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="1" />
          <rect x="18" y="20" width="8" height="3" fill="#92400e" />
          <circle cx="42" cy="18" r="4" fill="#22c55e" />
          <line x1="28" y1="26" x2="28" y2="12" stroke="#334155" strokeWidth="1.8" />
          <circle cx="28" cy="11" r="2.2" fill="#fef08a" />
        </svg>
      );
    case 'lighthouse':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <ellipse cx="32" cy="36" rx="16" ry="5" fill="#0369a1" opacity="0.6" />
          <polygon points="27,34 30,12 34,12 37,34" fill="#f8fafc" stroke="#dc2626" strokeWidth="1.4" />
          <rect x="29" y="8" width="6" height="5" fill="#fef08a" />
          <polygon points="35,10 54,6 54,14" fill="#fef08a" opacity="0.45" />
        </svg>
      );
    case 'waterbus_stop':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <ellipse cx="32" cy="33" rx="20" ry="6" fill="#0284c7" opacity="0.7" />
          <rect x="14" y="16" width="20" height="11" rx="1.5" fill="#92400e" stroke="#f59e0b" strokeWidth="1" />
          <polygon points="12,16 24,9 36,16" fill="#0ea5e9" />
          <polygon points="34,27 52,27 48,33 36,33" fill="#f8fafc" stroke="#0284c7" strokeWidth="1" />
        </svg>
      );
    case 'subway_tunnel':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <rect x="8" y="20" width="48" height="12" rx="4" fill="#1e293b" stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="4 2" />
          <line x1="12" y1="26" x2="52" y2="26" stroke="#ef4444" strokeWidth="3" />
          <circle cx="32" cy="26" r="4" fill="#38bdf8" />
        </svg>
      );
    case 'subway_station':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <rect x="14" y="14" width="36" height="18" rx="2" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
          <rect x="20" y="19" width="24" height="10" rx="1" fill="#1e293b" />
          <circle cx="32" cy="14" r="5" fill="#0284c7" stroke="#f8fafc" strokeWidth="1.2" />
          <text x="32" y="16.5" textAnchor="middle" fill="#ffffff" fontSize="7" fontWeight="800">M</text>
        </svg>
      );
    case 'interchange_station':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <rect x="10" y="13" width="44" height="20" rx="2" fill="#1e293b" stroke="#facc15" strokeWidth="1.5" />
          <line x1="12" y1="26" x2="52" y2="26" stroke="#38bdf8" strokeWidth="2.4" />
          <line x1="12" y1="30" x2="52" y2="30" stroke="#ef4444" strokeWidth="2.4" />
          <circle cx="32" cy="12" r="5" fill="#f59e0b" stroke="#fef08a" strokeWidth="1" />
          <text x="32" y="14.5" textAnchor="middle" fill="#0f172a" fontSize="6.5" fontWeight="800">X</text>
        </svg>
      );
    case 'airport':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="8,30 32,20 56,30 32,40" fill="#334155" />
          <line x1="14" y1="29" x2="48" y2="29" stroke="#f8fafc" strokeWidth="1.6" strokeDasharray="3 2" />
          <rect x="18" y="13" width="16" height="10" fill="#0ea5e9" stroke="#e0f2fe" strokeWidth="1" />
          <rect x="38" y="9" width="5" height="15" fill="#cbd5e1" />
          <polygon points="28,10 38,6 44,10" fill="#f8fafc" />
        </svg>
      );
    case 'heliport':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <circle cx="32" cy="24" r="14" fill="#334155" stroke="#facc15" strokeWidth="1.8" />
          <text x="32" y="28.5" textAnchor="middle" fill="#fef08a" fontSize="13" fontWeight="900">H</text>
        </svg>
      );
    case 'cruise_pier':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <rect x="6" y="26" width="52" height="12" fill="#0284c7" opacity="0.6" />
          <rect x="12" y="19" width="24" height="9" fill="#94a3b8" />
          <polygon points="22,19 48,19 52,26 24,26" fill="#f8fafc" stroke="#0369a1" strokeWidth="1" />
          <rect x="28" y="13" width="14" height="6" fill="#38bdf8" />
        </svg>
      );
    case 'fishing_harbor':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <rect x="8" y="27" width="48" height="10" fill="#0369a1" opacity="0.65" />
          <rect x="14" y="17" width="16" height="11" fill="#f59e0b" />
          <polygon points="12,17 22,11 32,17" fill="#b45309" />
          <polygon points="34,25 48,25 45,30 36,30" fill="#e2e8f0" />
        </svg>
      );
    case 'food_stall_street':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <rect x="10" y="24" width="44" height="11" fill="#475569" />
          <rect x="14" y="17" width="14" height="10" fill="#ef4444" stroke="#fef08a" strokeWidth="1" />
          <rect x="34" y="17" width="14" height="10" fill="#f97316" stroke="#fef08a" strokeWidth="1" />
          <circle cx="21" cy="13" r="2.2" fill="#fde047" />
          <circle cx="32" cy="13" r="2.2" fill="#f43f5e" />
          <circle cx="43" cy="13" r="2.2" fill="#fde047" />
        </svg>
      );
    case 'gallery_street':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <rect x="12" y="16" width="40" height="18" rx="2" fill="#e2e8f0" stroke="#38bdf8" strokeWidth="1.2" />
          <rect x="17" y="20" width="9" height="8" fill="#c084fc" />
          <rect x="29" y="20" width="9" height="8" fill="#38bdf8" />
          <rect x="41" y="20" width="7" height="8" fill="#f59e0b" />
        </svg>
      );
    case 'sightseeing_bus_stop':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <rect x="12" y="20" width="28" height="12" rx="2" fill="#f43f5e" stroke="#f8fafc" strokeWidth="1" />
          <rect x="15" y="22" width="10" height="5" fill="#bae6fd" />
          <rect x="27" y="22" width="10" height="5" fill="#bae6fd" />
          <line x1="46" y1="34" x2="46" y2="12" stroke="#cbd5e1" strokeWidth="2" />
          <circle cx="46" cy="12" r="4" fill="#0ea5e9" />
        </svg>
      );
    case 'wedding_venue':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <polygon points="10,30 32,20 54,30 32,39" fill="#fdf2f8" stroke="#f472b6" strokeWidth="1.2" />
          <rect x="20" y="16" width="24" height="13" fill="#ffffff" stroke="#f472b6" strokeWidth="1.2" />
          <polygon points="18,16 32,7 46,16" fill="#f472b6" />
          <path d="M32 13 C30 10 26 11 28 14 L32 18 L36 14 C38 11 34 10 32 13 Z" fill="#ec4899" />
        </svg>
      );
    case 'bridge_lightup':
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <line x1="8" y1="28" x2="56" y2="28" stroke="#334155" strokeWidth="5" />
          <line x1="8" y1="25" x2="56" y2="25" stroke="#38bdf8" strokeWidth="2.2" />
          <line x1="24" y1="28" x2="24" y2="10" stroke="#e2e8f0" strokeWidth="2.4" />
          <line x1="40" y1="28" x2="40" y2="10" stroke="#e2e8f0" strokeWidth="2.4" />
          <line x1="24" y1="11" x2="10" y2="27" stroke="#facc15" strokeWidth="1" />
          <line x1="40" y1="11" x2="54" y2="27" stroke="#facc15" strokeWidth="1" />
          <circle cx="24" cy="9" r="2.2" fill="#facc15" />
          <circle cx="40" cy="9" r="2.2" fill="#facc15" />
        </svg>
      );
    case 'inspect':
    default:
      return (
        <svg viewBox="0 0 64 44" className="w-12 h-9" aria-hidden="true">
          <circle cx="29" cy="20" r="9" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" strokeWidth="2.4" />
          <line x1="35" y1="26" x2="45" y2="35" stroke="#facc15" strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      );
  }
};
