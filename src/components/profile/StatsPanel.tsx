import React from 'react';
import { Flame, Sprout, Target, Trophy } from 'lucide-react';
import type { UserStats } from '../../utils/userStats';

const Stat: React.FC<{ icon: React.ReactNode; value: React.ReactNode; label: string }> = ({
  icon,
  value,
  label,
}) => (
  <div className="rounded-2xl border-2 border-b-4 border-iron-800 bg-white p-4 text-center">
    <div className="mb-1 flex justify-center">{icon}</div>
    <div className="font-display text-2xl font-extrabold text-ash-200">{value}</div>
    <div className="mt-0.5 text-sm font-bold text-ash-400">{label}</div>
  </div>
);

const StatsPanel: React.FC<{ stats: UserStats }> = ({ stats }) => (
  <div className="plate p-5">
    <div className="mb-4 font-display text-xl font-bold text-ash-200">Progress</div>

    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <Stat
        icon={<Flame size={24} fill="#FF9F2E" strokeWidth={0} />}
        value={stats.currentStreak}
        label={stats.currentStreak === 1 ? 'day streak' : 'day streak'}
      />
      <Stat icon={<Target size={24} color="#C93A30" strokeWidth={2.4} />} value={stats.versesRefined} label="verses planted" />
      <Stat icon={<Trophy size={24} color="#E0A21A" strokeWidth={2.4} />} value={stats.dailyBest} label="best daily" />
      <Stat icon={<Sprout size={24} color="#F07A1A" strokeWidth={2.4} />} value={stats.furnaceBest} label="sprint best" />
    </div>

    {stats.bestStreak > 0 && (
      <div className="mt-3 text-center text-sm font-bold text-ash-400">
        Longest streak: <span className="text-ash-300">{stats.bestStreak} days</span>
      </div>
    )}
  </div>
);

export default StatsPanel;
