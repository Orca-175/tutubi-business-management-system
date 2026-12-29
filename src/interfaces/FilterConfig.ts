export interface FilterConfig {
  normal?: ({
    field: string;
    label: string;
    // Choices for a select. Defaults to every value the field has in the
    // collection.
    options?: readonly string[];
    type: 'select' | 'text';
  })[];
  ranged?: ({
    field: string;
    label: string;
    type: 'date' | 'number';
  })[];
}

