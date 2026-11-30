import { TableHeaderInterface } from '../../../types/table';

export const tableHeader: TableHeaderInterface[] = [
  {
    key: 'session',
    nestedKey: 'session.name',
    type: 'text',
    name: 'Session',
    sortable: true,
    filterable: true,
    align: 'left',
  },
  {
    key: 'termString',
    type: 'text',
    name: 'Term',
    sortable: true,
    filterable: true,
    align: 'left',
  },
  {
    key: 'termStartDate',
    type: 'date',
    name: 'Term Start Date',
    sortable: true,
    filterable: false,
    align: 'left',
  },
  {
    key: 'termEndDate',
    type: 'date',
    name: 'Term End Date',
    sortable: true,
    filterable: false,
    align: 'left',
  },
  {
    key: 'noOfOpenedDays',
    type: 'number',
    name: 'Number of Opened Days',
    sortable: true,
    filterable: true,
    align: 'left',
  },
  {
    key: 'isCurrent',
    type: 'boolean',
    name: 'Is Current',
    sortable: true,
    filterable: true,
    align: 'left',
  }
];
