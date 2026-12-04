import { CartesianGrid, Legend, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts';

import adminHome from './AdminHome.module.scss';

interface Props<T> {
  data: T[];
  label: string;
  lineDataKeys: (keyof T)[];
  width?: number;
  xAxisDataKey: keyof T;
}

export function DashboardLineChart<T>({
  data,
  label,
  lineDataKeys,
  width,
  xAxisDataKey,
}: Props<T>) {
  return (
    <div className={adminHome.chartCard}>
      <h3>{label}</h3>
      <LineChart
        data={data}
        height={300}
        margin={{ right: 10, top: 10 }}
        responsive={true}
        width={width ? width : '100%'}
      >
        <CartesianGrid
          strokeDasharray={[3, 3]}
        />

        {lineDataKeys.map((key, index) => {
          const hue = (273 + (index / lineDataKeys.length) * 360) % 360;

          return(
            <Line
              dataKey={key as string}
              stroke={`hsl(${hue}, 50%, 50%)`}
              type="monotone"
            />
          );
        })}

        <XAxis
          dataKey={xAxisDataKey as string}
          interval={0}
          tickFormatter={value => (value % 5 === 0 ? value : '')}
        />
        <YAxis />

        <Tooltip />
        <Legend />
      </LineChart>
    </div>
  );
}

