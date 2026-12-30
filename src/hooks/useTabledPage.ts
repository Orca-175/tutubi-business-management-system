import type { FirestoreDataConverter, QueryFilterConstraint } from 'firebase/firestore';

import { type Dispatch, type SetStateAction, useState } from 'react';

import type { FilterFieldValues } from '../interfaces/FilterFieldValues';

import { getFilterFieldOptions } from '../firebase/queries/getFilterFieldOptions';
import { refreshData } from '../firebase/queries/refreshData';
import { useFilters } from './useFilters';
import { usePagination } from './usePagination';
import { useRangeFilters } from './useRangeFilters';

const NO_CONSTRAINTS: QueryFilterConstraint[] = [];

// baseConstraints limit the page to part of the collection, on top of any
// filters the user sets. They have to be the same array on every render, or the
// page will keep reloading.
//
// T should be one of the Firestore collection types which exclude the docId
// (ex. Supplier instead of SupplierData)
export function useTabledPage<T>(
  collectionString: string,
  converter: FirestoreDataConverter<T>,
  initialOrderByField: string,
  setData: Dispatch<SetStateAction<(T & { docId: string })[]>>,
  itemsPerPage: number = 20,
  initialOrderByDirection: 'asc' | 'desc' = 'asc',
  baseConstraints: QueryFilterConstraint[] = NO_CONSTRAINTS,
  initialFilterFieldValues?: FilterFieldValues,
) {
  const [orderByField, setOrderByField] = useState(initialOrderByField);
  const [orderByDirection, setOrderByDirection] = useState<'asc' | 'desc'>(initialOrderByDirection);

  const filters = useFilters(initialFilterFieldValues);
  const rangeFilters = useRangeFilters();

  const pagination = usePagination(setData, collectionString, converter, itemsPerPage);

  const refreshPage = async () => {
    await refreshData(
      collectionString,
      converter,
      [...baseConstraints, ...filters.queryConstraints, ...rangeFilters.rangeQueryConstraints],
      itemsPerPage,
      orderByField,
      orderByDirection,
      setData,
      pagination.initPagination,
    );

    getFilterFieldOptions(collectionString, filters.setFilterFieldOptions);
  };

  return {
    baseConstraints: baseConstraints,
    filters: filters,
    itemsPerPage: itemsPerPage,
    orderByDirection: orderByDirection,
    orderByField: orderByField,
    pagination: pagination,
    rangeFilters: rangeFilters,
    refreshPage: refreshPage,
    setOrderByDirection: setOrderByDirection,
    setOrderByField: setOrderByField,
  };
}

