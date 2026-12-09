import type { LedgerPurchaseData } from 'shared/interfaces/firestore-collections';

import classNames from 'classnames';
import { and, collection, doc, getDoc, getDocs, limit, orderBy, query, startAt } from 'firebase/firestore';
import { Fragment, useContext, useEffect, useState } from 'react';
import { BiChevronDown, BiChevronUp } from 'react-icons/bi';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import { ApplyFiltersButton } from '../../components/FilterInputs/ApplyFiltersButton';
import { FilterSelectInput } from '../../components/FilterInputs/FilterInputs';
import { FilterDateRangeInput, FilterNumberRangeInput } from '../../components/FilterInputs/FilterRangeInputs';
import { PaginationButtons } from '../../components/PaginationButtons/PaginationButtons';
import { purchaseConverter } from '../../firebase/converters/collectionConverters';
import { db } from '../../firebase/firebase';
import { useFilters } from '../../hooks/useFilters';
import { usePagination } from '../../hooks/usePagination';
import { useRangeFilters } from '../../hooks/useRangeFilters';
import adminCommon from '../../styles/common-styles/AdminCommon.module.scss';
import { handleExpandTable } from '../../utils/helpers/handleExpandTable';
import { LedgerTabContext } from './LedgerTabContext';

export function LedgerPurchases() {
  const [purchasesData, setPurchaseData] = useState<LedgerPurchaseData[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [orderByString, setOrderByString] = useState('transactionId');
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
  } = usePagination(setPurchaseData, collections.ledgerPurchases, purchaseConverter, itemsPerPage);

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
    async function getInitialPurchaseData() {
      const docs = (await getDocs(query(
        collection(db, collections.ledgerPurchases)
          .withConverter(purchaseConverter),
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
      setPurchaseData(data);
      setIsLoading(false);
    }

    async function getPurchaseDataAtTabCursor() {
      const startAtCursor = await getDoc(doc(db, collections.ledgerPurchases, tabCursor));

      const docs = (await getDocs(query(
        collection(db, collections.ledgerPurchases)
          .withConverter(purchaseConverter),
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
      setPurchaseData(data);
      setIsLoading(false);
    }

    async function getFilterFieldOptions() {
      const document = await getDoc(doc(db, 'filterFieldOptions', collections.ledgerPurchases));
      if (!document.exists()) {
        return;
      }

      const data = document.data();

      setFilterFieldOptions(data);
    }

    async function refreshPurchaseData() {
      const docs = (await getDocs(query(
        collection(db, collections.ledgerPurchases)
          .withConverter(purchaseConverter),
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
      setPurchaseData(data);
    }

    if (isLoading) {
      if (tabCursor !== '') {
        getPurchaseDataAtTabCursor();
      } else {
        getInitialPurchaseData();
      }
      getFilterFieldOptions();
    } else if (tabCursor === '') {
      refreshPurchaseData();
    }
  }, [
    initPagination,
    isLoading,
    orderByDirection,
    orderByString,
    queryConstraints,
    rangeQueryConstraints,
    setFilterFieldOptions,
    tabCursor,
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
        <>
          <div className={adminCommon.filters}>
            <div className={adminCommon.filterInputs}>
              <div className={adminCommon.normalInputs}>
                <FilterSelectInput
                  field="supplierName"
                  filterFieldValues={filterFieldValues}
                  id="supplierName"
                  label="Supplier"
                  options={filterFieldOptions.supplierName}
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
                  field="totalCost"
                  filterRangeFieldValues={filterRangeFieldValues}
                  id="totalCost"
                  label="Total cost"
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
        </>
      }

      <div className={adminCommon.card}>
        <div className={adminCommon.tableContainer}>
          {isLoading ? (
            'Loading...'
          ) : purchasesData.length === 0 ? (
            'Data not found.'
          ) : (
            <PurchasesTable
              purchasesData={purchasesData}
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

function PurchasesTable({ purchasesData, tabCursor }: {
  purchasesData: LedgerPurchaseData[];
  tabCursor: string;
}) {
  const [expanded, setExpanded] = useState<string[]>([]);

  return (
    <table className={adminCommon.tableAdmin}>
      <thead>
        <tr>
          <th>Transaction</th>
          <th>Created at</th>
          <th>Supplier</th>
          <th>Total cost</th>
          <th className={adminCommon.tableButtonHeading}>More</th>
        </tr>
      </thead>
      <tbody>
        {purchasesData.map(data => {
          const createdAt = data.createdAt.toDate().toLocaleDateString();

          return (
            <Fragment key={data.docId}>
              <tr
                className={classNames(data.docId === tabCursor && adminCommon.highlightRow)}
                key={data.docId}
              >
                <td>{data.transactionId}</td>
                <td>{createdAt}</td>
                <td>{data.supplierName}</td>
                <td>{data.totalCost}</td>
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
                  <td colSpan={5}>
                    <div className={adminCommon.subtableContainer}>
                      <table>
                        <thead>
                          <tr>
                            <th>Product</th>
                            <th>Bought at</th>
                            <th>Quantity</th>
                            <th>Total</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.itemList.map(item => {
                            return (
                              <tr>
                                <td>{item.productName}</td>
                                <td>{item.priceCost}</td>
                                <td>{item.quantity}</td>
                                <td>{item.totalCost}</td>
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

