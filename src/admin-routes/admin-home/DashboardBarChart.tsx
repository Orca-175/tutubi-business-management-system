import type { ReactNode } from 'react';

import { BarChart, CartesianGrid, Legend, Tooltip, XAxis } from 'recharts';

import adminHome from './AdminHome.module.scss';

interface Props<T> {
  children: ReactNode;
  data: T[];
  label: string;
  width?: number;
}

export function DashboardBarChart<T>({
  children,
  data,
  label,
  width,
}: Props<T>) {
  return (
    <div className={adminHome.chartCard}>
      <h3>{label}</h3>
      <BarChart
        data={data}
        height={300}
        margin={{ right: 10, top: 10 }}
        responsive={true}
        width={width ? width : '100%'}
      >
        <CartesianGrid
          strokeDasharray={[3, 3]}
        />

        {children}

        <Tooltip />
        <Legend />
      </BarChart>
    </div>
  );
}

