import type { Order } from 'shared/interfaces/firestore-collections';

import adminCommon from '../../styles/common-styles/AdminCommon.module.scss';
import { formatPeso } from '../../utils/helpers/formatting';

// The expanded part of an order's row. Items are listed per inventory batch,
// so staff know which batches to pack from.
export function OrderItemList({ itemList }: { itemList: Order['itemList']; }) {
  return (
    <div className={adminCommon.subtableContainer}>
      <table>
        <thead>
          <tr>
            <th>Product</th>
            <th>Batch number</th>
            <th>Quantity</th>
            <th>Total cost</th>
            <th>Total revenue</th>
            <th>Profit</th>
          </tr>
        </thead>
        <tbody>
          {itemList.map(item => (
            <tr key={item.productId + item.inventoryEntryId}>
              <td>{item.productName}</td>
              <td>{item.batchNumber}</td>
              <td>{item.quantity} kg</td>
              <td>{formatPeso(item.totalCost)}</td>
              <td>{formatPeso(item.totalRevenue)}</td>
              <td>{formatPeso(item.profit)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
