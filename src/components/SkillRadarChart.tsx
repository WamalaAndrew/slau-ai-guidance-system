import React from 'react';
import {
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { buildSkillRadarData } from '../utils/skillChart';

interface SkillRadarChartProps {
  studentSkills: Record<string, number>;
  careerPathId: string;
  careerPathTitle: string;
}

export function SkillRadarChart({
  studentSkills,
  careerPathId,
  careerPathTitle,
}: SkillRadarChartProps) {
  const data = buildSkillRadarData(studentSkills, careerPathId);

  return (
    <div
      data-testid="skill-radar-chart"
      aria-label={`Skill proficiency comparison radar chart for ${careerPathTitle}`}
      className="h-[295px] w-full min-w-0 sm:h-[325px]"
    >
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart
          cx="50%"
          cy="48%"
          outerRadius="58%"
          margin={{ top: 12, right: 28, bottom: 18, left: 28 }}
          data={data}
        >
          <PolarGrid stroke="#CBD5E1" />
          <PolarAngleAxis
            dataKey="shortLabel"
            tick={{ fill: '#334155', fontSize: 10.5, fontWeight: 500 }}
          />
          <PolarRadiusAxis
            angle={90}
            domain={[0, 5]}
            tickCount={6}
            tick={{ fill: '#64748B', fontSize: 10 }}
          />
          <Radar
            name="Your Proficiency"
            dataKey="student"
            stroke="#0F294A"
            fill="#0F294A"
            fillOpacity={0.28}
            strokeWidth={2}
          />
          <Radar
            name={`${careerPathTitle} Requirement`}
            dataKey="required"
            stroke="#B45309"
            fill="#D97706"
            fillOpacity={0.12}
            strokeWidth={2}
            strokeDasharray="4 4"
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#E2E8F0',
              borderRadius: '6px',
              fontSize: '12px',
            }}
          />
          <Legend
            wrapperStyle={{ fontSize: '11px', paddingTop: '14px' }}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
