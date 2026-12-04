import type { LedgerSaleData } from 'shared/interfaces/firestore-collections';

import classNames from 'classnames';
import { and, collection, doc, getDoc, getDocs, limit, orderBy, query, startAt } from 'firebase/firestore';
import { Fragment, useContext, useEffect, useState } from 'react';
import { BiChevronDown, BiChevronUp } from 'react-icons/bi';
import { fullNameToString } from 'shared/helpers';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import { ApplyFiltersButton } from '../../components/FilterInputs/ApplyFiltersButton';
import { FilterTextInput } from '../../components/FilterInputs/FilterInputs';
import { FilterDateRangeInput, FilterNumberRangeInput } from '../../components/FilterInputs/FilterRangeInputs';
import { PaginationButtons } from '../../components/PaginationButtons/PaginationButtons';
import { saleConverter } from '../../firebase/converters/collectionConverters';
import { db } from '../../firebase/firebase';
import { useFilters } from '../../hooks/useFilters';
import { usePagination } from '../../hooks/usePagination';
import { useRangeFilters } from '../../hooks/useRangeFilters';
import adminCommon from '../../styles/common-styles/AdminCommon.module.scss';
import { handleExpandTable } from '../../utils/helpers/handleExpandTable';
import { LedgerTabContext } from './LedgerTabContext';

export function Sales() {
  const [salesData, setSalesData] = useState<LedgerSaleData[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [orderByString, setOrderByString] = useState('createdAt');
  const [orderByDirection, setOrderByDirection] = useState<'asc' | 'desc'>('desc');
  const [areFiltersExpanded, setAreFiltersExpanded] = useState(false);

  const itemsPerPage = 20;

  const {
    currentStartDocId,
    getFilteredPageStack,
    handleNextBtnClick,
    handlePageBtnClick,
    handlePrevBtnClick,
    initPagination,
    nextPageExists,
    pageStack,
    prevPageExists,
  } = usePagination(setSalesData, collections.ledgerSales, saleConverter, itemsPerPage);

  const {
    applyFilters,
    filterFieldOptions,
    filterFieldValues,
    queryConstraints,
    setFilterFieldOptions,
    setFilterFieldValues,
  } = useFilters();

  const {
    applyRangeFilters,
    filterRangeFieldValues,
    rangeQueryConstraints,
    setFilterRangeFieldValues,
  } = useRangeFilters();

  const { setTabCursor, tabCursor } = useContext(LedgerTabContext);

  useEffect(() => {
    async function getInitialSalesData() {
      const docs = (await getDocs(query(
        collection(db, collections.ledgerSales)
          .withConverter(saleConverter),
        limit(itemsPerPage + 1),
        orderBy(orderByString, orderByDirection),
      ))).docs;
      const nextPageExists = docs.length > itemsPerPage;

      if (nextPageExists) {
        docs.pop();
      }

      const data = docs.map(doc => {
        return { docId: doc.id, ...doc.data() };
      });

      initPagination(docs[0], docs.at(-1)!, nextPageExists);
      setSalesData(data);
      setIsLoading(false);
    }

    async function getSalesDataAtTabCursor() {
      const startAtCursor = await getDoc(doc(db, collections.ledgerSales, tabCursor));

      const docs = (await getDocs(query(
        collection(db, collections.ledgerSales)
          .withConverter(saleConverter),
        limit(itemsPerPage + 1),
        orderBy(orderByString, orderByDirection),
        startAt(startAtCursor),
      ))).docs;
      const nextPageExists = docs.length > itemsPerPage;

      if (nextPageExists) {
        docs.pop();
      }

      const data = docs.map(doc => {
        return { docId: doc.id, ...doc.data() };
      });

      initPagination(docs[0], docs.at(-1)!, nextPageExists);
      setSalesData(data);
      setIsLoading(false);
    }

    async function getFilterFieldOptions() {
      const document = await getDoc(doc(db, 'filterFieldOptions', collections.ledgerSales));
      if (!document.exists()) {
        return;
      }

      const data = document.data();

      setFilterFieldOptions(data);
    }

    async function refreshSalesData() {
      const docs = (await getDocs(query(
        collection(db, collections.ledgerSales)
          .withConverter(saleConverter),
        and(
          ...queryConstraints,
          ...rangeQueryConstraints,
        ),
        limit(itemsPerPage + 1),
        orderBy(orderByString, orderByDirection),
      ))).docs;
      const nextPageExists = docs.length > itemsPerPage;

      if (nextPageExists) {
        docs.pop();
      }

      const data = docs.map(doc => ({ docId: doc.id, ...doc.data() }));

      initPagination(docs[0], docs.at(-1)!, nextPageExists);
      setSalesData(data);
    }

    if (isLoading) {
      if (tabCursor !== '') {
        getSalesDataAtTabCursor();
      } else {
        getInitialSalesData();
      }
      getFilterFieldOptions();
    } else if (tabCursor === '') {
      refreshSalesData();
    }
  }, [
    initPagination,
    isLoading,
    orderByDirection,
    orderByString,
    queryConstraints,
    rangeQueryConstraints,
    tabCursor,
    setFilterFieldOptions,
  ]);

  return (
    <>
      <div className={adminCommon.toggleFiltersButtonContainer}>
        <button
          className={adminCommon.toggleFiltersButton}
          onClick={() => setAreFiltersExpanded(prev => !prev)}
        >
          {areFiltersExpanded ? (
            <>
              Hide Filters <BiChevronUp />
            </>
          ) : (
            <>
              Show Filters <BiChevronDown />
            </>
          )}
        </button>

        <hr />
      </div>

      {(areFiltersExpanded && Object.keys(filterFieldOptions).length > 0) &&
        <div className={adminCommon.filters}>
          <div className={adminCommon.filterInputs}>
            <div className={adminCommon.normalInputs}>
              <FilterTextInput
                field="customerNameString"
                filterFieldValues={filterFieldValues}
                id="customerNameString"
                label="Customer"
                setFilterFieldValues={setFilterFieldValues}
              />
            </div>

            <div className={adminCommon.rangeInputs}>
              <FilterDateRangeInput
                field="createdAt"
                filterRangeFieldValues={filterRangeFieldValues}
                id="createdAt"
                label="Created at"
                setFilterRangeFieldValues={setFilterRangeFieldValues}
              />
              <FilterNumberRangeInput
                field="totalRevenue"
                filterRangeFieldValues={filterRangeFieldValues}
                id="totalRevenue"
                label="Total revenue"
                setFilterRangeFieldValues={setFilterRangeFieldValues}
              />
              <FilterNumberRangeInput
                field="totalProfit"
                filterRangeFieldValues={filterRangeFieldValues}
                id="totalProfit"
                label="Total profit"
                setFilterRangeFieldValues={setFilterRangeFieldValues}
              />
            </div>
          </div>

          <div className={adminCommon.filterButtonContainer}>
            <ApplyFiltersButton
              onClick={() => {
                applyFilters();
                applyRangeFilters();
                setTabCursor('');
              }}
            />
          </div>
        </div>
      }

      <div className={adminCommon.card}>
        <div className={adminCommon.tableContainer}>
          {isLoading ? (
            'Loading...'
          ) : salesData.length === 0 ? (
            'Data not found.'
          ) : (
            <SalesTable
              salesData={salesData}
              tabCursor={tabCursor}
            />
          )}
        </div>
      </div>

      <PaginationButtons
        currentStartDocId={currentStartDocId}
        getFilteredPageStack={getFilteredPageStack}
        handleNextBtnClick={handleNextBtnClick}
        handlePageBtnClick={handlePageBtnClick}
        handlePrevBtnClick={handlePrevBtnClick}
        nextPageExists={nextPageExists}
        orderByDirection={orderByDirection}
        orderByString={orderByString}
        pageStack={pageStack}
        prevPageExists={prevPageExists}
      />
    </>
  );
}

function SalesTable({ salesData, tabCursor }: {
  salesData: LedgerSaleData[];
  tabCursor: string;
}) {
  const [expanded, setExpanded] = useState<string[]>([]);

  return (
    <table className={adminCommon.tableAdmin}>
      <thead>
        <tr>
          <th>Transaction</th>
          <th>Created at</th>
          <th>Customer</th>
          <th>Total revenue</th>
          <th>Total profit</th>
          <th className={adminCommon.tableButtonHeading}>More</th>
        </tr>
      </thead>
      <tbody>
        {salesData.map(data => {
          const createdAt = data.createdAt.toDate().toLocaleDateString();
          const customer = data.customerId === '' ? (
            data.customerName.firstName
          ) : (
            fullNameToString(data.customerName)
          );

          return (
            <Fragment key={data.docId}>
              <tr
                className={
                  classNames(data.docId === tabCursor && adminCommon.highlightRow)
                }
                key={data.docId}
              >
                <td>{data.transactionId}</td>
                <td>{createdAt}</td>
                <td>{customer}</td>
                <td>PHP {data.totalRevenue}</td>
                <td>PHP {data.totalProfit}</td>
                <td className={adminCommon.tableButtonCell}>
                  <button
                    className={adminCommon.tableButtonNormal}
                    onClick={() => {
                      handleExpandTable(setExpanded, expanded, data.docId);
                    }}
                  >
                    {expanded.includes(data.docId) ? (
                      <BiChevronUp />
                    ) : (
                      <BiChevronDown />
                    )}
                  </button>
                </td>
              </tr>

              {expanded.includes(data.docId) &&
                <tr>
                  <td colSpan={6}>
                    <div className={adminCommon.subtableContainer}>
                      <table>
                        <thead>
                          <tr>
                            <th>Product</th>
                            <th>Quantity</th>
                            <th>Bought at</th>
                            <th>Sold at</th>
                            <th>Profit</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.itemList.map(item => {
                            return (
                              <tr key={item.productId}>
                                <td>{item.productName}</td>
                                <td>{item.quantity}</td>
                                <td>{item.priceCost}</td>
                                <td>{item.priceSold}</td>
                                <td>{item.profit}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </td>
                </tr>
              }
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}

