'use client';

import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export function VehicleRevenueChart({
  data,
}: {
  data: Array<{ name_en: string; revenue_bdt: number; expense_bdt: number; net_profit_bdt: number }>;
}) {
  return (
    <div className="w-full h-64 min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
          <CartesianGrid stroke="var(--glass-border-subtle)" strokeDasharray="3 3" />
          <XAxis
            dataKey="name_en"
            tick={{ fill: 'currentColor', fontSize: 11 }}
            axisLine={{ stroke: 'var(--glass-border)' }}
          />
          <YAxis
            tick={{ fill: 'currentColor', fontSize: 11 }}
            axisLine={{ stroke: 'var(--glass-border)' }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'rgba(12,12,15,0.92)',
              border: '1px solid rgba(255,255,255,0.25)',
              borderRadius: '12px',
              color: '#fff',
              fontSize: '12px',
            }}
          />
          <Bar dataKey="revenue_bdt" name="Revenue (৳)" fill="var(--cta-primary-bg)" radius={[6, 6, 0, 0]} />
          <Bar dataKey="expense_bdt" name="Expenses (৳)" fill="var(--text-muted)" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
