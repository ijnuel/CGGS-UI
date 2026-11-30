import { TableHeaderInterface } from '../../../types/table';

const STATUS = ['Pending', 'Approved', 'Rejected', 'Enrolled'];

// The old columns (fullName, email, phone) did not exist on an application, so rows showed only "0"
export const tableHeader: TableHeaderInterface[] = [
  { key: 'firstName', type: 'text', name: 'First Name', sortable: true, filterable: true, align: 'left' },
  { key: 'lastName', type: 'text', name: 'Last Name', sortable: true, filterable: true, align: 'left' },
  {
    key: 'classLevel', type: 'text', name: 'Class Applied For', sortable: false, filterable: false, align: 'left',
    format: (v: any) => (v ? [v.programmeType?.name ?? v.name, v.level].filter(x => x !== undefined && x !== null && x !== '').join(' ') : '—'),
  },
  {
    key: 'family', type: 'text', name: 'Family', sortable: false, filterable: false, align: 'left',
    format: (v: any) => (v ? [[v.firstName, v.lastName].filter(Boolean).join(' '), v.familyNo].filter(Boolean).join(' - ') : '—'),
  },
  { key: 'phoneNumber', type: 'text', name: 'Phone Number', sortable: true, filterable: true, align: 'left' },
  { key: 'status', type: 'text', name: 'Status', sortable: true, filterable: false, align: 'left', format: (v: number) => STATUS[v] ?? String(v ?? '') },
];
