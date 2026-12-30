import React from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  KEY_TRACKED_SKILLS,
  SkillProgressionPoint,
  summarizeSkillGrowth,
} from '../utils/skillProgression';

interface SkillProgressionChartProps {
  points: SkillProgressionPoint[];
}

export function SkillProgressionChart({ points }: SkillProgressionChartProps) {
  const summary = summarizeSkillGrowth(points);

  if (points.length === 0) {
    return (
      <div
        data-testid="skill-progression-empty"
        className="rounded-md border border-dashed border-slate-300 bg-slate-50/70 px-4 py-10 text-center"
      >
        <p className="text-sm font-medium text-slate-800">
          No survey checkpoints recorded yet
        </p>
        <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500">
          Complete the Appendix A questionnaire below with your current skill category ratings to begin plotting your development trajectory over time.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div
        data-testid="skill-progression-chart"
        aria-label="Student skill development over time based on survey submissions"
        className="h-[260px] w-full min-w-0 sm:h-[300px]"
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={points}
            margin={{ top: 10, right: 16, left: -16, bottom: 6 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
            <XAxis
              dataKey="checkpoint"
              tick={{ fill: '#475569', fontSize: 11 }}
              tickMargin={8}
            />
            <YAxis
              domain={[1, 5]}
              ticks={[1, 2, 3, 4, 5]}
              tick={{ fill: '#64748B', fontSize: 11 }}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#FFFFFF',
                borderColor: '#CBD5E1',
                borderRadius: '6px',
                fontSize: '12px',
              }}
            />
            <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
            {KEY_TRACKED_SKILLS.map((skill) => (
              <Line
                key={skill.dataKey}
                type="monotone"
                dataKey={skill.dataKey}
                name={skill.label}
                stroke={skill.color}
                strokeWidth={2.2}
                dot={{ r: 4, strokeWidth: 1.5, fill: '#FFFFFF' }}
                activeDot={{ r: 6 }}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4">
        {summary.map((item) => (
          <div key={item.key} className="min-w-0">
            <p className="truncate text-[11px] font-medium text-slate-500" title={item.key}>
              {item.label}
            </p>
            <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
              <span className="text-sm font-semibold text-slate-900">
                {item.latest.toFixed(1)} / 5
              </span>
              {points.length >= 2 && (
                <span
                  className={`text-xs font-medium ${
                    item.delta > 0
                      ? 'text-emerald-700'
                      : item.delta < 0
                        ? 'text-amber-700'
                        : 'text-slate-500'
                  }`}
                >
                  {item.delta > 0 ? `+${item.delta.toFixed(1)}` : item.delta.toFixed(1)}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
