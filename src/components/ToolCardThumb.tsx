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
          <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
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
          <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
            <polygon points="6,31 44,9 58,15 20,37" fill="#334155" stroke="#38bdf8" strokeWidth="1.5" />
            <polygon points="20,37 58,15 58,25 20,39" fill="#64748b" />
            <line x1="15" y1="33" x2="49" y2="13" stroke="#facc15" strokeWidth="1.8" strokeDasharray="4 3" />
          </svg>
        );
      }
      return (
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
          <polygon points="6,26 42,8 58,16 22,34" fill="#334155" stroke="#64748b" strokeWidth="1.5" />
          <polygon points="6,26 22,34 22,38 6,30" fill="#1e293b" />
          <polygon points="22,34 58,16 58,20 22,38" fill="#0f172a" />
          <line x1="16" y1="29" x2="48" y2="13" stroke="#facc15" strokeWidth="1.8" strokeDasharray="4 3" />
          <line x1="9" y1="24.5" x2="41" y2="8.5" stroke="#94a3b8" strokeWidth="1" />
          <line x1="19" y1="32.5" x2="55" y2="14.5" stroke="#94a3b8" strokeWidth="1" />
        </svg>
      );
    case 'water_pipe':
      return (
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
          <polygon points="8,24 44,8 56,14 20,30" fill="#1e293b" opacity="0.45" stroke="#64748b" strokeWidth="1" />
          <line x1="12" y1="28" x2="50" y2="11" stroke="#38bdf8" strokeWidth="5" strokeLinecap="round" />
          <line x1="26" y1="22" x2="42" y2="31" stroke="#0284c7" strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="26" cy="22" r="3.5" fill="#bae6fd" />
        </svg>
      );
    case 'power_cable':
      return (
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
          <polygon points="8,24 44,8 56,14 20,30" fill="#1e293b" opacity="0.45" stroke="#64748b" strokeWidth="1" />
          <line x1="12" y1="28" x2="50" y2="11" stroke="#facc15" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="28" y1="21" x2="44" y2="30" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" />
          <polygon points="31,7 26,17 31,17 28,26 37,14 32,14" fill="#fef08a" />
        </svg>
      );
    case 'zone_residential':
      return (
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
          <polygon points="10,24 32,14 54,24 32,34" fill="#16a34a" opacity="0.35" stroke="#4ade80" strokeWidth="1.5" />
          <polygon points="22,22 32,17 42,22 32,27" fill="#cbd5e1" />
          <polygon points="22,22 32,27 32,33 22,28" fill="#e2c9a8" />
          <polygon points="32,27 42,22 42,28 32,33" fill="#c2a382" />
          <polygon points="20,21 32,12 44,21 32,25" fill="#b45309" />
        </svg>
      );
    case 'zone_commercial':
      return (
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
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
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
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
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
          <polygon points="12,24 32,14 52,24 32,34" fill="#334155" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="3 2" />
          <line x1="24" y1="19" x2="40" y2="29" stroke="#f87171" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="40" y1="19" x2="24" y2="29" stroke="#f87171" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'wind_turbine':
      return (
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
          <ellipse cx="32" cy="34" rx="14" ry="5" fill="#166534" opacity="0.55" />
          <rect x="30.5" y="15" width="3" height="19" fill="#e2e8f0" />
          <line x1="32" y1="16" x2="32" y2="4" stroke="#f8fafc" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="32" y1="16" x2="21" y2="22" stroke="#f8fafc" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="32" y1="16" x2="43" y2="22" stroke="#f8fafc" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="32" cy="16" r="2.2" fill="#38bdf8" />
        </svg>
      );
    case 'coal_plant':
      return (
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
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
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
          <ellipse cx="32" cy="34" rx="13" ry="5" fill="#1e293b" opacity="0.6" />
          <line x1="25" y1="33" x2="29" y2="18" stroke="#94a3b8" strokeWidth="2" />
          <line x1="39" y1="33" x2="35" y2="18" stroke="#94a3b8" strokeWidth="2" />
          <rect x="24" y="10" width="16" height="10" rx="2" fill="#38bdf8" stroke="#bae6fd" strokeWidth="1.2" />
          <polygon points="23,10 32,5 41,10" fill="#0284c7" />
        </svg>
      );
    case 'park_small':
      return (
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
          <polygon points="10,26 32,16 54,26 32,36" fill="#22c55e" stroke="#86efac" strokeWidth="1.3" />
          <circle cx="24" cy="21" r="5" fill="#15803d" />
          <circle cx="38" cy="19" r="5.5" fill="#166534" />
          <circle cx="31" cy="25" r="4.5" fill="#16a34a" />
          <rect x="28" y="29" width="8" height="2" fill="#92400e" />
        </svg>
      );
    case 'fountain_plaza':
      return (
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
          <polygon points="10,26 32,16 54,26 32,36" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="1.3" />
          <ellipse cx="32" cy="26" rx="11" ry="5.5" fill="#0ea5e9" stroke="#e2e8f0" strokeWidth="1.5" />
          <line x1="32" y1="25" x2="32" y2="13" stroke="#bae6fd" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="32" cy="13" r="3" fill="#e0f2fe" opacity="0.85" />
        </svg>
      );
    case 'solar_plant':
      return (
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
          <polygon points="8,28 32,18 56,28 32,38" fill="#64748b" />
          <polygon points="16,22 28,15 36,19 24,26" fill="#1d4ed8" stroke="#93c5fd" strokeWidth="1" />
          <polygon points="28,28 40,21 48,25 36,32" fill="#1e3a8a" stroke="#93c5fd" strokeWidth="1" />
          <line x1="20" y1="20" x2="29" y2="24" stroke="#bae6fd" strokeWidth="0.9" />
          <line x1="32" y1="26" x2="41" y2="30" stroke="#bae6fd" strokeWidth="0.9" />
        </svg>
      );
    case 'recycling_center':
      return (
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
          <polygon points="10,27 32,18 54,27 32,36" fill="#94a3b8" />
          <polygon points="15,19 32,12 46,18 29,25" fill="#15803d" stroke="#86efac" strokeWidth="1" />
          <polygon points="15,19 29,25 29,31 15,25" fill="#64748b" />
          <circle cx="38" cy="27" r="3" fill="#38bdf8" />
          <circle cx="44" cy="24" r="3" fill="#facc15" />
        </svg>
      );
    case 'sewage_plant':
      return (
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
          <polygon points="8,28 32,18 56,28 32,38" fill="#64748b" />
          <ellipse cx="24" cy="25" rx="9" ry="5" fill="#0ea5e9" stroke="#e2e8f0" strokeWidth="1.4" />
          <ellipse cx="40" cy="23" rx="7" ry="4" fill="#10b981" stroke="#cbd5e1" strokeWidth="1.2" />
          <rect x="28" y="28" width="14" height="7" fill="#f8fafc" stroke="#38bdf8" strokeWidth="1" />
        </svg>
      );
    case 'garbage_dump':
      return (
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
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
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
          <polygon points="8,27 32,17 56,27 32,37" fill="#4ade80" opacity="0.45" stroke="#86efac" strokeWidth="1" />
          <rect x="18" y="18" width="28" height="11" fill="#c2410c" />
          <rect x="28" y="10" width="8" height="12" fill="#f8fafc" />
          <polygon points="27,10 32,4 37,10" fill="#dc2626" />
          <circle cx="32" cy="14" r="2" fill="#facc15" />
        </svg>
      );
    case 'hospital':
      return (
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
          <polygon points="12,26 32,17 52,26 32,35" fill="#94a3b8" />
          <rect x="19" y="13" width="26" height="16" rx="1.5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
          <rect x="29" y="16" width="6" height="2" fill="#ef4444" />
          <rect x="31" y="14" width="2" height="6" fill="#ef4444" />
          <circle cx="40" cy="15" r="3" fill="#334155" />
        </svg>
      );
    case 'bus_depot':
      return (
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
          <polygon points="8,27 32,17 56,27 32,37" fill="#334155" />
          <rect x="16" y="15" width="24" height="10" rx="1.5" fill="#0d9488" stroke="#5eead4" strokeWidth="1" />
          <rect x="24" y="23" width="18" height="8" rx="1.5" fill="#14b8a6" stroke="#f8fafc" strokeWidth="1" />
          <circle cx="28" cy="31" r="2" fill="#0f172a" />
          <circle cx="38" cy="31" r="2" fill="#0f172a" />
        </svg>
      );
    case 'police_station':
      return (
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
          <polygon points="14,22 32,13 50,22 32,31" fill="#1d4ed8" />
          <polygon points="14,22 32,31 32,37 14,28" fill="#1e3a8a" />
          <polygon points="32,31 50,22 50,28 32,37" fill="#172554" />
          <circle cx="32" cy="18" r="2.6" fill="#60a5fa" />
        </svg>
      );
    case 'fire_station':
      return (
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
          <polygon points="14,22 32,13 50,22 32,31" fill="#dc2626" />
          <polygon points="14,22 32,31 32,37 14,28" fill="#b91c1c" />
          <polygon points="32,31 50,22 50,28 32,37" fill="#7f1d1d" />
          <rect x="20" y="25" width="5" height="6" fill="#f8fafc" />
          <rect x="38" y="25" width="5" height="6" fill="#f8fafc" />
        </svg>
      );
    case 'terrain_raise':
      return (
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
          <path d="M8,32 Q22,30 32,14 Q42,30 56,32 Z" fill="#22c55e" stroke="#86efac" strokeWidth="1.4" />
          <path d="M32,6 L27,13 L30,13 L30,20 L34,20 L34,13 L37,13 Z" fill="#fef08a" />
        </svg>
      );
    case 'terrain_lower':
      return (
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
          <path d="M8,18 L20,18 Q32,35 44,18 L56,18 L56,34 L8,34 Z" fill="#0284c7" opacity="0.7" />
          <path d="M8,18 L20,18 Q32,35 44,18 L56,18" fill="none" stroke="#38bdf8" strokeWidth="1.8" />
          <path d="M32,24 L27,17 L30,17 L30,10 L34,10 L34,17 L37,17 Z" fill="#bae6fd" />
        </svg>
      );
    case 'terrain_level':
      return (
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
          <polygon points="10,25 32,17 54,25 32,33" fill="#4ade80" opacity="0.45" stroke="#facc15" strokeWidth="1.6" />
          <line x1="16" y1="15" x2="48" y2="15" stroke="#fef08a" strokeWidth="2.2" />
        </svg>
      );
    case 'plant_tree':
      return (
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
          <ellipse cx="32" cy="34" rx="14" ry="5" fill="#166534" opacity="0.55" />
          <rect x="23" y="25" width="3" height="8" fill="#78350f" />
          <polygon points="24.5,11 16,27 33,27" fill="#22c55e" />
          <rect x="37" y="24" width="3" height="9" fill="#78350f" />
          <polygon points="38.5,8 29,26 48,26" fill="#16a34a" />
        </svg>
      );
    case 'expand_area':
      return (
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
          <rect x="14" y="8" width="16" height="12" fill="#1e293b" stroke="#64748b" strokeWidth="1.2" />
          <rect x="34" y="8" width="16" height="12" fill="#10b981" opacity="0.55" stroke="#34d399" strokeWidth="1.6" />
          <rect x="14" y="24" width="16" height="12" fill="#0284c7" opacity="0.45" stroke="#38bdf8" strokeWidth="1.2" />
          <rect x="34" y="24" width="16" height="12" fill="#1e293b" stroke="#64748b" strokeWidth="1.2" />
        </svg>
      );
    case 'bulldoze':
      return (
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
          <rect x="22" y="18" width="18" height="11" rx="2" fill="#f59e0b" />
          <rect x="27" y="12" width="10" height="7" rx="1" fill="#fbbf24" />
          <rect x="20" y="28" width="22" height="5" rx="2" fill="#334155" />
          <polygon points="14,23 21,21 21,33 13,31" fill="#cbd5e1" />
        </svg>
      );
    case 'inspect':
    default:
      return (
        <svg viewBox="0 0 64 44" className="w-14 h-10" aria-hidden="true">
          <circle cx="29" cy="20" r="9" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" strokeWidth="2.4" />
          <line x1="35" y1="26" x2="45" y2="35" stroke="#facc15" strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      );
  }
};
