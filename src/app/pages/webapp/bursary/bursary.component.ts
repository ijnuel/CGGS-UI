import { Component } from '@angular/core';
import { SidebarItemsInterface } from '../../../types/sidebar';

@Component({
  selector: 'app-bursary',
  templateUrl: './bursary.component.html',
  styleUrls: ['./bursary.component.scss'],
})
export class BursaryComponent {
  cards: SidebarItemsInterface[] = [
    {
      name: 'Fee Types',
      icon: '',
      matIcon: 'label',
      description: 'Manage fee type categories',
      roles: [],
      url: '/app/bursary/fee-type',
    },
    {
      name: 'Fee Setup',
      icon: '',
      matIcon: 'tune',
      description: 'Configure fee amounts per class and term; copy a class\'s setup to other classes',
      roles: [],
      url: '/app/bursary/fee-setup',
    },
    {
      name: 'Generate Fees',
      icon: '',
      matIcon: 'receipt_long',
      description: 'Generate a term\'s fees for one, several or all classes',
      roles: [],
      url: '/app/bursary/generate-fees',
    },
    {
      name: 'Class Fees & Bulk Payments',
      icon: '',
      matIcon: 'groups',
      description: 'Open a class to see each student\'s fees and post payments for many students; also reminders, statements, receipts and fee waivers',
      roles: [],
      url: '/app/class',
    },
    {
      name: 'Payments',
      icon: '',
      matIcon: 'payments',
      description: 'View and track all fee payments',
      roles: [],
      url: '/app/bursary/payments',
    },
    {
      name: 'Transactions',
      icon: '',
      matIcon: 'account_balance_wallet',
      description: 'View gateway transactions and verify pending ones',
      roles: [],
      url: '/app/bursary/transactions',
    },
    {
      name: 'Refunds',
      icon: '',
      matIcon: 'undo',
      description: 'Review refund requests; process or reject several at once',
      roles: [],
      url: '/app/bursary/refunds',
    },
    {
      name: 'Reports',
      icon: '',
      matIcon: 'assessment',
      description: 'Debtors, collections, cash book, statements, reconciliation and audit reports',
      roles: [],
      url: '/app/bursary/reports',
    },
  ];
}
