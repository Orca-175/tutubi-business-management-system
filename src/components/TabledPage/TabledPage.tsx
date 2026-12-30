import { type Dispatch, type ReactElement, type SetStateAction, useCallback, useContext, useEffect, useState } from 'react';
import { BiChevronDown, BiChevronUp } from 'react-icons/bi';

import type { FilterConfig } from '../../interfaces/FilterConfig';

import { TabledPageContext } from '../../context/TabledPageContext';
import { getCollectionConverter } from '../../firebase/converters/collectionConverter';
import { getFilterFieldOptions } from '../../firebase/queries/getFilterFieldOptions';
import { refreshData } from '../../firebase/queries/refreshData';
import adminCommon from '../../styles/common-styles/AdminCommon.module.scss';
import { ApplyFiltersButton } from '../FilterInputs/ApplyFiltersButton';
import { FilterSelectInput, FilterTextInput } from '../FilterInputs/FilterInputs';
import { FilterDateRangeInput, FilterNumberRangeInput } from '../FilterInputs/FilterRangeInputs';
import { PaginationButtons } from '../PaginationButtons/PaginationButtons';

interface Props<T> {
  children: ReactElement;
  collectionString: string;
  filterConfig?: FilterConfig;
  setData: Dispatch<SetStateAction<(T & { docId: string })[]>>;

  // docId of a document to start the first page at, so a specific row can be
  // shown when coming from another tab. Ignored while filters are applied.
  startAtDocId?: string;

  // setOrderByDirection
  // setOrderByString
}

export function TabledPage<T>({
  children,
  collectionString,
  filterConfig,
  setData,
  startAtDocId,
}: Props<T>) {
  const [isLoading, setIsLoading] = useState(true);
  const [areFiltersExpanded, setAreFiltersExpanded] = useState(false);

  const getConverter = useCallback(() => {
    return getCollectionConverter<T>();
  }, []);

  const {
    baseConstraints,
    filters,
    itemsPerPage,
    orderByDirection,
    orderByField,
    pagination,
    rangeFilters,
    refreshCount,
  } = useContext(TabledPageContext);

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
  } = pagination;

  const {
    applyFilters,
    filterFieldOptions,
    filterFieldValues,
    queryConstraints,
    setFilterFieldOptions,
    setFilterFieldValues,
  } = filters;

  const {
    applyRangeFilters,
    filterRangeFieldValues,
    rangeQueryConstraints,
    setFilterRangeFieldValues,
  } = rangeFilters;

  // This is the only place the first page is loaded: on mount, when the filters
  // change, and when refreshPage is called
  useEffect(() => {
    // Set when a newer load replaces this one, so a slow response can't
    // overwrite the newer data
    let isOutdated = false;

    async function loadFirstPage() {
      const filterConstraints = [...queryConstraints, ...rangeQueryConstraints];

      const { data, endDoc, nextPageExists, startDoc } = await refreshData<T>(
        collectionString,
        getConverter(),
        [...baseConstraints, ...filterConstraints],
        itemsPerPage,
        orderByField,
        orderByDirection,
        // Filtered results are always shown from the beginning
        filterConstraints.length === 0 ? startAtDocId : undefined,
      );

      if (isOutdated) {
        return;
      }

      setData(data);
      initPagination(startDoc, endDoc, nextPageExists);
      setIsLoading(false);
    }

    loadFirstPage();

    return () => {
      isOutdated = true;
    };
  }, [
    baseConstraints,
    collectionString,
    getConverter,
    initPagination,
    itemsPerPage,
    orderByField,
    orderByDirection,
    queryConstraints,
    rangeQueryConstraints,
    refreshCount,
    setData,
    startAtDocId,
  ]);

  useEffect(() => {
    getFilterFieldOptions(collectionString, setFilterFieldOptions);
  }, [collectionString, refreshCount, setFilterFieldOptions]);

  // Every page has to be loaded with the same filters as the first one
  const pageConstraints = [...baseConstraints, ...queryConstraints, ...rangeQueryConstraints];

  return (
    <>
      {filterConfig &&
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

          {areFiltersExpanded &&
            <div className={adminCommon.filters}>
              <div className={adminCommon.filterInputs}>
                {filterConfig.normal &&
                  <div className={adminCommon.normalInputs}>
                    {filterConfig.normal.map(filter => {
                      // When a field is a nested property in a Firestore map, get
                      // the name of the deepest property
                      const deepestField = filter.field.split('.').at(-1);

                      if (filter.type === 'text') {
                        return (
                          <FilterTextInput
                            field={filter.field}
                            filterFieldValues={filterFieldValues}
                            id={deepestField}
                            key={filter.field + filter.type}
                            label={filter.label}
                            setFilterFieldValues={setFilterFieldValues}
                          />
                        );
                      } else if (filter.type === 'select') {
                        return (
                          <FilterSelectInput
                            field={filter.field}
                            filterFieldValues={filterFieldValues}
                            id={deepestField}
                            key={filter.field + filter.type}
                            label={filter.label}
                            options={filter.options ?? filterFieldOptions[deepestField]}
                            setFilterFieldValues={setFilterFieldValues}
                          />
                        );
                      }
                    })}
                  </div>
                }

                {filterConfig.ranged &&
                  <div className={adminCommon.rangeInputs}>
                    {filterConfig.ranged.map(filter => {
                      if (filter.type === 'date') {
                        return (
                          <FilterDateRangeInput
                            field={filter.field}
                            filterRangeFieldValues={filterRangeFieldValues}
                            id={filter.field}
                            key={filter.field + filter.type}
                            label={filter.label}
                            setFilterRangeFieldValues={setFilterRangeFieldValues}
                          />
                        ); 
                      } else if (filter.type === 'number') {
                        return (
                          <FilterNumberRangeInput
                            field={filter.field}
                            filterRangeFieldValues={filterRangeFieldValues}
                            id={filter.field}
                            key={filter.field + filter.type}
                            label={filter.label}
                            setFilterRangeFieldValues={setFilterRangeFieldValues}
                          />
                        );
                      }
                    })}
                  </div>
                }
              </div>

              <div className={adminCommon.filterButtonContainer}>
                <ApplyFiltersButton
                  onClick={() => {
                    applyFilters();
                    applyRangeFilters();
                  }}
                />
              </div>
            </div>
          }
        </>
      }

      <div className={adminCommon.card}>
        {isLoading ? (
          'Loading...'
        ) : (
          children
        )}
      </div>

      <PaginationButtons
        currentStartDocId={currentStartDocId}
        getFilteredPageStack={getFilteredPageStack}
        handleNextBtnClick={(field, direction) => handleNextBtnClick(field, direction, pageConstraints)}
        handlePageBtnClick={(field, direction, pageNumber) => handlePageBtnClick(field, direction, pageNumber, pageConstraints)}
        handlePrevBtnClick={(field, direction) => handlePrevBtnClick(field, direction, pageConstraints)}
        nextPageExists={nextPageExists}
        orderByDirection={orderByDirection}
        orderByString={orderByField}
        pageStack={pageStack}
        prevPageExists={prevPageExists}
      />
    </>
  );
}

