import type { ReactNode } from 'react';

import adminCommon from '../../styles/common-styles/AdminCommon.module.scss';
import adminhome from './AdminHome.module.scss';
import styles from './KpiCard.module.scss';

interface Props {
  children: ReactNode;
  label: string;
}

export function KpiCard({
  children,
  label,
}: Props) {
  return (
    <div className={adminCommon.card}>
      <h3 className={styles.label}>{label}</h3>

      <div className={styles.cardContent}>
        {children}
      </div>
    </div>
  );
}

