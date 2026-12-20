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

const VARIABLE_COLORS = ['#76e4cf', '#91a8ff', '#f4b76b', '#e898da', '#9cda76'];

function formatNumber(value, digits = 6) {
  if (!Number.isFinite(value)) return '∞';
  if (value !== 0 && (Math.abs(value) >= 1e8 || Math.abs(value) < 1e-5)) {
    return value.toExponential(3);
  }
  return Number(value.toPrecision(digits)).toString();
}

function IterationChart({ iterations, variableCount }) {
  const chartData = iterations.map((entry) => {
    const point = { iteration: entry.iteration };
    entry.values.forEach((value, index) => {
      point[`x${index + 1}`] = value;
    });
    return point;
  });

  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
        <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 5" vertical={false} />
        <XAxis dataKey="iteration" tick={{ fill: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} />
        <YAxis tick={{ fill: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} width={48} domain={['auto', 'auto']} />
        <Tooltip
          contentStyle={{ background: 'var(--tooltip)', border: '1px solid var(--border)', borderRadius: 12, color: 'var(--text)' }}
          labelStyle={{ color: 'var(--muted)' }}
          formatter={(value, name) => [formatNumber(value), name]}
          labelFormatter={(value) => `Iteration ${value}`}
        />
        <Legend wrapperStyle={{ fontSize: 12, color: 'var(--muted)', paddingTop: 12 }} />
        {Array.from({ length: variableCount }, (_, index) => (
          <Line
            key={index}
            type="monotone"
            dataKey={`x${index + 1}`}
            name={`x${index + 1}`}
            stroke={VARIABLE_COLORS[index]}
            strokeWidth={2.5}
            dot={{ r: 2, strokeWidth: 0 }}
            activeDot={{ r: 5 }}
            isAnimationActive
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

export default IterationChart;
