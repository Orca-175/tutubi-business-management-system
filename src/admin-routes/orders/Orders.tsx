import type { Order, OrderData } from 'shared/interfaces/firestore-collections';

import classNames from 'classnames';
import { useState } from 'react';
import { BiChevronDown, BiChevronUp, BiSolidEdit, BiSolidTagX } from 'react-icons/bi';
import { addressToString, fullNameToString } from 'shared/helpers';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import type { FilterConfig } from '../../interfaces/FilterConfig';

import { DeleteDataDialog } from '../../components/DeleteDialog/DeleteDataDialog';
import { EditDataForm } from '../../components/InputForms/EditDataForm';
import { TableCardButtons } from '../../components/TableCardButtons';
import { TabledPage } from '../../components/TabledPage/TabledPage';
import { TabledPageContext } from '../../context/TabledPageContext';
import { getCollectionConverter } from '../../firebase/converters/collectionConverter';
import { useMutableTableData } from '../../hooks/useMutableTableData';
import { useTableCardButtons } from '../../hooks/useTableCardButtons';
import { useTabledPage } from '../../hooks/useTabledPage';
import adminCommon from '../../styles/common-styles/AdminCommon.module.scss';
import { capitalize } from '../../utils/strings';

interface OrdersTableProps {
  isDeleteMode: boolean;
  ordersData: OrderData[];
}

export function Orders() {
  const [ordersData, setOrdersData] = useState<OrderData[]>([]);

  const {
    isDeleteMode,
    isMoreExpanded,
    setIsDeleteMode,
    setIsMoreExpanded,
  } = useTableCardButtons();

  const tabledPageProps = useTabledPage(
    collections.orders,
    getCollectionConverter<Order>(),
    'createdAt',
    setOrdersData,
  );

  const filterConfig: FilterConfig = {
    normal: [
      {
        field: 'product',
        label: 'Product name',
        type: 'text',
      },
      {
        field: 'status',
        label: 'Order status',
        type: 'select',
      },
      {
        field: 'paymentMethod',
        label: 'Payment method',
        type: 'select',
      },
      {
        field: 'paymentStatus',
        label: 'Payment status',
        type: 'select',
      },
    ],
    ranged: [
      {
        field: 'createdAt',
        label: 'Created at',
        type: 'date',
      },
      {
        field: 'quantity',
        label: 'Quantity',
        type: 'number',
      },
    ],
  };

  return (
    <div className={adminCommon.root}>
      <h2>Orders</h2>

      <hr />

      <TabledPageContext value={{ ...tabledPageProps }}>
        <TabledPage
          collectionString={collections.orders}
          filterConfig={filterConfig}
          setData={setOrdersData}
        >
          <>
            <TableCardButtons
              isDeleteMode={isDeleteMode}
              isMoreExpanded={isMoreExpanded}
              setIsDeleteMode={setIsDeleteMode}
              setIsMoreExpanded={setIsMoreExpanded}
            />

            {ordersData.length === 0 ? (
              <div className={adminCommon.dataNotFoundMessage}>
                Data not found.
              </div>
            ) : (
              <div className={adminCommon.tableContainer}>
                <OrdersTable
                  isDeleteMode={isDeleteMode}
                  ordersData={ordersData}
                />
              </div>
            )}
          </>
        </TabledPage>
      </TabledPageContext>

    </div>
  );
}

// Cash is handed over when the order arrives, so it can only be recorded as
// paid once the order has left the business. Cashless orders are marked paid
// by the payment provider instead.
function canCollectCash(order: Order) {
  return (
    order.paymentMethod === 'cash' &&
    order.paymentStatus === 'Unpaid' &&
    (order.status === 'Out for delivery' || order.status === 'Received')
  );
}

function OrdersTable({
  isDeleteMode,
  ordersData,
}: OrdersTableProps) {
  const {
    cleanupDataForDialogs,
    dataToDelete,
    deleteDataFormRef,
    editDataFormRef,
    originalData,
    setDataToDelete,
    setOriginalData,
  } = useMutableTableData<OrderData>();

  const [expanded, setExpanded] = useState<string[]>([]);

  return (
    <>
      <table className={adminCommon.tableAdmin}>
        <thead>
          <tr>
            <th>Created at</th>
            <th>Customer</th>
            <th>Total revenue</th>
            <th>Total profit</th>
            <th>Address</th>
            <th>Status</th>
            <th>Payment method</th>
            <th>Payment status</th>
            <th className={adminCommon.tableButtonHeading}>More</th>
            {isDeleteMode ? (
              <th className={adminCommon.tableButtonHeading}>Delete</th>
            ) : (
              <th className={adminCommon.tableButtonHeading}>Edit</th>
            )}
          </tr>
        </thead>
        <tbody>
          {ordersData.map(data => {
            const createdAt = data.createdAt.toDate().toLocaleDateString();

            // A received order can still be edited to record its cash, in case
            // it wasn't recorded along with the delivery
            const isEditDisabled = data.status === 'Cancelled' ||
              (data.status === 'Received' && !canCollectCash(data));

            return (
              <>
                {/* Main table */}
                <tr key={data.docId}>
                  <td>{createdAt}</td>
                  <td>{fullNameToString(data.customerName)}</td>
                  <td>PHP {data.totalRevenue}</td>
                  <td>PHP {data.totalProfit}</td>
                  <td>{addressToString(data.customerAddress)}</td>
                  <td>{data.status}</td>
                  {/* Unset on reservations the customer hasn't committed to */}
                  <td>{data.paymentMethod ? capitalize(data.paymentMethod) : '--'}</td>
                  <td>{data.paymentStatus}</td>
                  <td className={adminCommon.tableButtonCell}>
                    <button
                      className={adminCommon.tableButtonNormal}
                      onClick={() => {
                        if (expanded.includes(data.docId)) {
                          setExpanded(expanded.toSpliced(expanded.findIndex(id => id === data.docId), 1));
                        } else {
                          const tempExpanded = [...expanded];
                          tempExpanded.push(data.docId);
                          setExpanded(tempExpanded);
                        }
                      }}
                    >
                      {expanded.includes(data.docId) ? (
                        <BiChevronUp />
                      ) : (
                        <BiChevronDown />
                      )}
                    </button>
                  </td>
                  {isDeleteMode ? (
                    <td className={adminCommon.tableButtonCell}>
                      <button
                        className={adminCommon.tableButtonDelete}
                        onClick={event => {
                          event.preventDefault();

                          setDataToDelete(data);
                        }}
                      >
                        <BiSolidTagX />
                      </button>
                    </td>
                  ) : (
                    <td className={adminCommon.tableButtonCell}>
                      <button
                        className={classNames(
                          isEditDisabled ? (
                            adminCommon.tableButtonDisabled
                          ) : (
                            adminCommon.tableButtonNormal
                          ),
                        )}
                        disabled={isEditDisabled}
                        onClick={event => {
                          event.preventDefault();

                          setOriginalData(data);
                        }}
                      >
                        <BiSolidEdit />
                      </button>
                    </td>
                  )}
                </tr>

                {/* Subtable (reservation info) */}
                {expanded.includes(data.docId) &&
                  <tr>
                    <td colSpan={10}>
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
                            {data.itemList.map(item => {
                              return (
                                <tr>
                                  <td>
                                    {item.productName}
                                  </td>
                                  <td>
                                    {item.batchNumber}
                                  </td>
                                  <td>
                                    {item.quantity}
                                  </td>
                                  <td>
                                    {item.totalCost}
                                  </td>
                                  <td>
                                    {item.totalRevenue}
                                  </td>
                                  <td>
                                    {item.profit}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </td>
                  </tr>
                }
              </>
            );
          })}
        </tbody>
      </table>

      {dataToDelete &&
        <DeleteDataDialog
          cleanupDataForDialogs={cleanupDataForDialogs}
          collectionString={collections.orders}
          docId={dataToDelete.docId}
          formRef={deleteDataFormRef}
          identifier={`${fullNameToString(dataToDelete.customerName)}'s order`}
        />
      }

      {originalData &&
        <EditDataForm<OrderData>
          cleanupDataForDialogs={cleanupDataForDialogs}
          collectionString={collections.orders}
          formRef={editDataFormRef}
          heading={'Edit order'}
          initialData={originalData}
          inputsGroups={[
            [{
              // A received order is final
              disabled: originalData.status === 'Received',
              field: 'status',
              label: 'Status',
              // A received order shows its own status, since it isn't an option
              optionDefault: originalData.status === 'Received' ? {
                label: 'Received',
                value: 'Received',
              } : {
                label: originalData.isReservation ? 'Reserved' : 'New',
                value: originalData.isReservation ? 'Reserved' : 'New',
              },
              options: [
                // A reservation can only move on once the customer has followed
                // through by choosing a payment method. Until then, it can only
                // be cancelled.
                ...(originalData.isReservation && !originalData.paymentMethod ? [] : [
                  {
                    label: 'Confirmed',
                    value: 'Confirmed',
                  },
                  {
                    label: 'Out for delivery',
                    value: 'Out for delivery',
                  },
                ]),
                // An order can only arrive once it has been sent out
                ...(originalData.status === 'Out for delivery' ? [{
                  label: 'Received',
                  value: 'Received',
                }] : []),
                {
                  label: 'Cancelled',
                  value: 'Cancelled',
                },
              ],
              type: 'select',
            }, {
              // Only cash is recorded here. Once paid, the field is locked so
              // the sale can't be recorded in the ledger twice.
              disabled: !canCollectCash(originalData),
              field: 'paymentStatus',
              label: 'Payment status',
              optionDefault: {
                label: 'Unpaid',
                value: 'Unpaid',
              },
              options: [
                {
                  label: 'Paid',
                  value: 'Paid',
                },
              ],
              type: 'select',
            }],
          ]}
        />
      }
    </>
  );
}
