import adminCommon from '../../styles/common-styles/AdminCommon.module.scss';
import styles from './AdminHome.module.scss';
import { DashboardLineChart } from './DashboardLineChart';

export function AdminHome() {
  const {
    alertsSummary,
    forecastProducts,
    grossProfit,
    salesTrend,
    totalOrders,
    totalRevenue,
  } = mockData();

  return (
    <div className={adminCommon.root}>
      <h2>Reports</h2>

      <hr />

      <div className={styles.kpiCards}>
        <div className={adminCommon.card}>
        </div>
        <div className={adminCommon.card}>
        </div>
        <div className={adminCommon.card}>
        </div>
        <div className={adminCommon.card}>
        </div>
      </div>

      <div className={styles.reports}>
        <DashboardLineChart
          data={salesTrend}
          label="This is a label"
          lineDataKeys={[
            'revenue',
            'profit',
          ]}
          xAxisDataKey={'day'}
        />

        <DashboardLineChart
          data={salesTrend}
          label="This is a label"
          lineDataKeys={[
            'revenue',
            'profit',
          ]}
          xAxisDataKey={'day'}
        />
      </div>

      <h2>Forecasts</h2>

      <hr className={styles.forecastsDivider} />

      <div className={styles.forecastsContainer}>
        <div className={styles.forecasts}>
          <DashboardLineChart
            data={salesTrend}
            label="This is a label"
            lineDataKeys={[
              'revenue',
              'profit',
            ]}
            width={600}
            xAxisDataKey={'day'}
          />

          <DashboardLineChart
            data={salesTrend}
            label="This is a label"
            lineDataKeys={[
              'revenue',
              'profit',
            ]}
            width={600}
            xAxisDataKey={'day'}
          />

          <DashboardLineChart
            data={salesTrend}
            label="This is a label"
            lineDataKeys={[
              'revenue',
              'profit',
            ]}
            width={600}
            xAxisDataKey={'day'}
          />
        </div>
      </div>
    </div>
  );
}

function mockData() {
  const totalRevenue = 80_000;
  const grossProfit = 50_000;
  const totalOrders = 400;

  const alertsSummary = {
    spoilageRiskBatches: 6,
    stockoutRiskProducts: 3,
  };

  const topProductsByVolume = [
    {
      productName: 'Beef Pata',
      quantitySold: 324,
    },
    {
      productName: 'Chicken Breast',
      quantitySold: 421,
    },
    {
      productName: 'Pork Belly',
      quantitySold: 285,
    },
    {
      productName: 'Chicken Leg',
      quantitySold: 125,
    },
    {
      productName: 'Beef Sirloin',
      quantitySold: 134,
    },
  ];

  const salesTrend = [
    { day: 1,  profit: 2775, revenue: 18500 },
    { day: 2,  profit: 2880, revenue: 19200 },
    { day: 3,  profit: 3600, revenue: 24000 },
    { day: 4,  profit: 4800, revenue: 32000 },
    { day: 5,  profit: 4350, revenue: 29000 },
    { day: 6,  profit: 2625, revenue: 17500 },
    { day: 7,  profit: 2700, revenue: 18000 },
    { day: 8,  profit: 2850, revenue: 19000 },
    { day: 9,  profit: 2925, revenue: 19500 },
    { day: 10, profit: 3750, revenue: 25000 },
    { day: 11, profit: 5025, revenue: 33500 },
    { day: 12, profit: 4500, revenue: 30000 },
    { day: 13, profit: 2700, revenue: 18000 },
    { day: 14, profit: 2775, revenue: 18500 },
    { day: 15, profit: 3300, revenue: 22000 }, // Quincena (Payday) bump
    { day: 16, profit: 3000, revenue: 20000 },
    { day: 17, profit: 3900, revenue: 26000 },
    { day: 18, profit: 5250, revenue: 35000 },
    { day: 19, profit: 4650, revenue: 31000 },
    { day: 20, profit: 2850, revenue: 19000 },
    { day: 21, profit: 2925, revenue: 19500 },
    { day: 22, profit: 3075, revenue: 20500 },
    { day: 23, profit: 3150, revenue: 21000 },
    { day: 24, profit: 4050, revenue: 27000 },
    { day: 25, profit: 5400, revenue: 36000 },
    { day: 26, profit: 4800, revenue: 32000 },
    { day: 27, profit: 3000, revenue: 20000 },
    { day: 28, profit: 3075, revenue: 20500 },
    { day: 29, profit: 3225, revenue: 21500 },
    { day: 30, profit: 3600, revenue: 24000 }, // End of month / Quincena bump
  ];

  const forecastProducts = {
    'Bistek Cut (Beef)': {
      forecastThisWeek: {
        friday: 5, monday: 2, saturday: 7, sunday: 6, thursday: 3, tuesday: 2, wednesday: 3,
      },
      pastSales: {
        friday:    [5, 4, 6, 3],
        monday:    [2, 1, 3, 2],
        saturday:  [7, 6, 8, 5],      // premium weekend cut
        sunday:    [6, 7, 5, 6],
        thursday:  [3, 4, 2, 3],
        tuesday:   [2, 2, 1, 3],
        wednesday: [3, 2, 4, 3],
      },
    },

    'Buto\'t Balat (Chicken)': {
      forecastThisWeek: {
        friday: 8, monday: 6, saturday: 9, sunday: 9, thursday: 7, tuesday: 6, wednesday: 7,
      },
      pastSales: {
        friday:    [8, 7, 9, 8],
        monday:    [6, 5, 7, 6],
        saturday:  [9, 8, 10, 7],
        sunday:    [9, 10, 8, 9],
        thursday:  [7, 8, 6, 7],
        tuesday:   [6, 7, 5, 6],
        wednesday: [7, 6, 8, 7],
      },
    },

    'Giniling (Ground Pork)': {
      forecastThisWeek: {
        friday: 7, monday: 8, saturday: 5, sunday: 5, thursday: 9, tuesday: 8, wednesday: 9,
      },
      pastSales: {
        friday:    [7, 6, 8, 7],
        monday:    [8, 7, 9, 6],
        saturday:  [5, 6, 4, 5],      // weekday staple, dips on weekends
        sunday:    [5, 4, 6, 5],
        thursday:  [9, 10, 8, 9],
        tuesday:   [8, 9, 7, 8],
        wednesday: [9, 8, 10, 7],
      },
    },

    'Liempo (Pork Belly)': {
      forecastThisWeek: {
        friday: 7, monday: 3, saturday: 11, sunday: 10, thursday: 4, tuesday: 3, wednesday: 4,
      },
      pastSales: {
        friday:    [7, 6, 8, 5],
        monday:    [3, 2, 4, 3],
        saturday:  [12, 10, 11, 9],   // weekend-heavy premium cut
        sunday:    [10, 9, 11, 8],
        thursday:  [4, 3, 4, 5],
        tuesday:   [3, 3, 2, 4],
        wednesday: [4, 3, 5, 3],
      },
    },

    'Pata (Pork Hock)': {
      forecastThisWeek: {
        friday: 3, monday: 1, saturday: 4, sunday: 3, thursday: 2, tuesday: 1, wednesday: 1,
      },
      pastSales: {
        friday:    [3, 2, 4, 2],
        monday:    [1, 0, 2, 1],
        saturday:  [4, 3, 5, 2],      // fiesta / weekend item
        sunday:    [3, 4, 2, 3],
        thursday:  [2, 1, 2, 1],
        tuesday:   [1, 1, 0, 2],
        wednesday: [1, 2, 1, 1],
      },
    },
  };

  return {
    alertsSummary,
    forecastProducts,
    grossProfit,
    salesTrend,
    topProductsByVolume,
    totalOrders,
    totalRevenue,
  };
}
