import type { FilterFieldOptions } from 'shared/interfaces/firestore-collections';

import { type QueryFilterConstraint, where } from 'firebase/firestore';
import { useState } from 'react';

import type { FilterFieldValues } from '../interfaces/FilterFieldValues';

// initialFilterFieldValues are filled in and applied from the start
export function useFilters(initialFilterFieldValues: FilterFieldValues = {}) {
  // Object that stores all the available options for each dropdown
  const [filterFieldOptions, setFilterFieldOptions] = useState<FilterFieldOptions>({});

  // Object that stores all the current values of each text or dropdown filter input
  const [filterFieldValues, setFilterFieldValues] = useState<FilterFieldValues>(initialFilterFieldValues);
  const [queryConstraints, setQueryConstraints] = useState<QueryFilterConstraint[]>(() => (
    getQueryConstraints(initialFilterFieldValues)
  ));

  function applyFilters() {
    setQueryConstraints(getQueryConstraints(filterFieldValues));
  }

  return {
    applyFilters: applyFilters,
    filterFieldOptions: filterFieldOptions,
    filterFieldValues: filterFieldValues,
    queryConstraints: queryConstraints,
    setFilterFieldOptions: setFilterFieldOptions,
    setFilterFieldValues: setFilterFieldValues,
  };
}

function getQueryConstraints(filterFieldValues: FilterFieldValues): QueryFilterConstraint[] {
  return Object.entries(filterFieldValues).flatMap(([field, value]) => {
    if (value === '') {
      return [];
    }

    let finalValue: boolean | number | string;

    if (value === 'true' || value === 'false') {
      finalValue = value === 'true' ? true : false;
    } else if (!Number.isNaN(Number(value))) {
      finalValue = Number(value);
    } else {
      finalValue = value;
    }

    return where(field, '==', finalValue);
  });
}
