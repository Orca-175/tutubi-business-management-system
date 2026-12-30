import type { InventoryEntry, InventoryEntryData } from 'shared/interfaces/firestore-collections';

import { useState } from 'react';
import { BiSolidEdit } from 'react-icons/bi';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import type { FilterConfig } from '../../interfaces/FilterConfig';

import { TabledPage } from '../../components/TabledPage/TabledPage';
import { TabledPageContext } from '../../context/TabledPageContext';
import { getCollectionConverter } from '../../firebase/converters/collectionConverter';
import { getNextBatchStatuses } from '../../firebase/mutations/changeBatchStatus';
import { useTabledPage } from '../../hooks/useTabledPage';
import adminCommon from '../../styles/common-styles/AdminCommon.module.scss';
import { formatBusinessDate } from '../../utils/helpers/formatting';
import { BatchStatusDialog } from './BatchStatusDialog';

interface Props {
  productNameToFilter?: string; // productName to filter by on mount
}

const BATCH_STATUSES: InventoryEntry['status'][] = ['Active', 'Depleted', 'Discarded', 'Expired', 'Spoiled'];

const inventoryConverter = getCollectionConverter<InventoryEntry>();

const filterConfig: FilterConfig = {
  normal: [
    {
      field: 'batchNumber',
      label: 'Batch number',
      type: 'text',
    },
    {
      field: 'productName',
      label: 'Product name',
      type: 'text',
    },
    {
      field: 'status',
      label: 'Status',
      options: BATCH_STATUSES,
      type: 'select',
    },
  ],
  ranged: [
    {
      field: 'currentQuantity',
      label: 'Current quantity',
      type: 'number',
    },
    {
      field: 'outgoingQuantity',
      label: 'Outgoing quantity',
      type: 'number',
    },
    {
      field: 'shelfLife',
      label: 'Shelf life',
      type: 'number',
    },
  ],
};

// Every inventory batch. Stock comes in through Supply Orders and Yield, and
// goes out through orders, so only a batch's status can be changed here.
export function AllStock({ productNameToFilter }: Props) {
  const [batches, setBatches] = useState<InventoryEntryData[]>([]);
  const [batchToEdit, setBatchToEdit] = useState<InventoryEntryData | null>(null);

  const tabledPage = useTabledPage(
    collections.inventory,
    inventoryConverter,
    'createdAt',
    setBatches,
    20,
    'asc',
    undefined,
    productNameToFilter ? { productName: productNameToFilter } : undefined,
  );

  return (
    <TabledPageContext value={tabledPage}>
      <TabledPage
        collectionString={collections.inventory}
        filterConfig={filterConfig}
        setData={setBatches}
      >
        {batches.length === 0 ? (
          <div className={adminCommon.dataNotFoundMessage}>No stock found.</div>
        ) : (
          <AllStockTable
            batches={batches}
            onEdit={setBatchToEdit}
          />
        )}
      </TabledPage>

      {batchToEdit && (
        <BatchStatusDialog
          batch={batchToEdit}
          onClose={() => setBatchToEdit(null)}
          onSaved={tabledPage.refreshPage}
        />
      )}
    </TabledPageContext>
  );
}

function AllStockTable({ batches, onEdit }: {
  batches: InventoryEntryData[];
  onEdit: (batch: InventoryEntryData) => void;
}) {
  return (
    <div className={adminCommon.tableContainer}>
      <table className={adminCommon.tableAdmin}>
        <thead>
          <tr>
            <th>Created at</th>
            <th>Batch number</th>
            <th>Product name</th>
            <th>Current quantity</th>
            <th>Outgoing quantity</th>
            <th>Reserved quantity</th>
            <th>Expires at</th>
            <th>Status</th>
            <th className={adminCommon.tableButtonHeading}>Edit</th>
          </tr>
        </thead>
        <tbody>
          {batches.map(batch => {
            const isEditDisabled = getNextBatchStatuses(batch).length === 0;

            return (
              <tr key={batch.docId}>
                <td>{formatBusinessDate(batch.createdAt.toMillis())}</td>
                <td>{batch.batchNumber}</td>
                <td>{batch.productName}</td>
                <td>{batch.currentQuantity} kg</td>
                <td>{batch.outgoingQuantity} kg</td>
                <td>{batch.reservedQuantity} kg</td>
                <td>{formatBusinessDate(batch.expiresAt.toMillis())}</td>
                <td>{batch.status}</td>
                <td className={adminCommon.tableButtonCell}>
                  <button
                    aria-label={`Change the status of ${batch.productName} batch ${batch.batchNumber}`}
                    className={isEditDisabled ? adminCommon.tableButtonDisabled : adminCommon.tableButtonNormal}
                    disabled={isEditDisabled}
                    onClick={() => onEdit(batch)}
                    type="button"
                  >
                    <BiSolidEdit />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
