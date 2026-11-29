export interface TableHeaderInterface {
  name: string;
  key: string;
  nestedKey?: string;
  sortable?: boolean;
  filterable?: boolean;
  type?: 'text' | 'number' | 'date' | 'boolean' | 'image';
  width?: string;
  align?: 'left' | 'center' | 'right';
  format?: (value: any, row?: any) => string;
  fallback?: (row: any) => string;
}

export interface TableActionInterface {
  key: string;
  label: string;
  icon: string;
  iconClass?: string;  // e.g. '!text-green-600'
  disabled?: (row: any) => boolean;
  show?: (row: any) => boolean;
}

// An action for the rows ticked in a table (shown in the selection bar)
export interface TableBulkActionInterface {
  key: string;
  label: string;
  icon: string;
  // Extra classes for the button, e.g. a colour
  class?: string;
}
