import React from 'react';
import { ShowcasePlayer } from './ShowcasePlayer';

interface TrailerModalProps {
  onClose: () => void;
}

export const TrailerModal: React.FC<TrailerModalProps> = ({ onClose }) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4"
      style={{ backgroundColor: 'rgba(2, 6, 23, 0.9)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Skyline Architect 9:16 実プレイ紹介映像"
      data-testid="trailer-modal"
    >
      <div
        className="w-full max-w-4xl max-h-[94vh] rounded-2xl border shadow-2xl overflow-hidden flex flex-col"
        style={{
          backgroundColor: '#090f1d',
          borderColor: 'rgba(56, 189, 248, 0.58)',
          color: '#f8fafc',
        }}
      >
        <ShowcasePlayer onClose={onClose} />
      </div>
    </div>
  );
};
