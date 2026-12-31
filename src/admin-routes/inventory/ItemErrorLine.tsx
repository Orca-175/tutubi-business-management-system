import type { SupplyOrder } from 'shared/interfaces/firestore-collections';

import classNames from 'classnames';

import { describeError, getErrorInstruction } from '../../utils/helpers/supplyOrderErrors';
import styles from './ItemErrorLine.module.scss';

interface Props {
  // Nothing is left to do, so it's only shown as a record
  isSettled: boolean;
  item: SupplyOrder['itemList'][number];
}

// Shows an item's error, how it was resolved and what to do with the item
export function ItemErrorLine({ isSettled, item }: Props) {
  const { resolution, type } = item.error;

  return (
    <div className={classNames(styles.root, isSettled && styles.settled)}>
      <div>
        <div className={styles.resolutionType}>
          {resolution?.type ?? 'Waiting for resolution'}
        </div>
        <div className={styles.details}>
          {type} | {describeError(item.error)}
        </div>

        <div>
          {!isSettled && <>{getErrorInstruction(item)}</>}
        </div>
      </div>

      {resolution?.note && <div className={styles.details}>Note: {resolution.note}</div>}
    </div>
  );
}
