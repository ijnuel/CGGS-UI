import { Component, OnDestroy } from '@angular/core';
import { BulkUserActionsService } from '../../../shared/bulk-user-actions/bulk-user-actions.service';
import { TableBulkActionInterface } from '../../../types/table';
import { Router, ActivatedRoute } from '@angular/router';
import { Observable, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { Actions, ofType } from '@ngrx/effects';
import { FamilyFacade } from '../../../store/family/family.facade';
import * as FamilyAction from '../../../store/family/family.actions';
import { FamilyListInterface } from '../../../types/family';
import { PaginatedResponseInterface, PageQueryInterface } from '../../../types';
import { TableHeaderInterface } from '../../../types/table';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialogComponent } from '../../../shared/confirm-dialog/confirm-dialog.component';
import { PeopleImportDialogComponent, PeopleImportDialogData } from '../../../shared/people-import-dialog/people-import-dialog.component';
import { ToastNotificationService, NotificationTypeEnums } from '../../../services/toast-notification.service';
import { tableHeader } from './table-header';

@Component({
  selector: 'app-family',
  templateUrl: './family.component.html',
  styleUrls: ['./family.component.scss'],
})
export class FamilyComponent implements OnDestroy {
  private destroy$ = new Subject<void>();
  familyList$: Observable<PaginatedResponseInterface<FamilyListInterface[]> | null>;
  loading$: Observable<boolean>;
  tableHeaderData: TableHeaderInterface[] = tableHeader;
  private lastQuery: PageQueryInterface = { start: 0, recordsPerPage: 10, pageIndex: 0 };

  // Account actions for ticked rows: assign a role, and (super admins) reset passwords
  bulkUserActions$: Observable<TableBulkActionInterface[]> = this.bulkUserActions.actions$();

  onBulkAction(event: { key: string; rows: any[] }) {
    this.bulkUserActions.handle(event.key, event.rows.map((row: any) => ({
      userId: row.userId,
      name: [row.firstName, row.middleName, row.lastName].filter(Boolean).join(' '),
    })));
  }

  constructor(
    private bulkUserActions: BulkUserActionsService,
    private router: Router,
    private route: ActivatedRoute,
    private familyFacade: FamilyFacade,
    private actions$: Actions,
    private dialog: MatDialog,
    private toastService: ToastNotificationService
  ) {
    this.familyList$ = this.familyFacade.familyList$;
    this.loading$ = this.familyFacade.loading$;

    this.actions$.pipe(
      ofType(FamilyAction.deleteFamilySuccess),
      takeUntil(this.destroy$)
    ).subscribe(() => {
      this.toastService.openToast('Family deleted successfully', NotificationTypeEnums.SUCCESS);
      this.familyFacade.getFamilyList(this.lastQuery);
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  onQueryChange(query: PageQueryInterface) {
    this.lastQuery = query;
    this.familyFacade.getFamilyList(query);
  }

  // Bulk import from Excel; each row is created with a login, as the Create form does
  openImport() {
    const data: PeopleImportDialogData = {
      title: 'Import Families', noun: 'families', controller: 'Family', importAction: 'ImportFamilies',
      templateFileName: 'Family_Import_Template.xlsx', loginLabel: 'Family No',
    };
    this.dialog.open(PeopleImportDialogComponent, { width: '640px', data })
      .afterClosed().subscribe((created) => { if (created) this.onRefresh(); });
  }

  onRefresh() {
    this.familyFacade.getFamilyList(this.lastQuery);
  }

  onView(row: FamilyListInterface) {
    this.router.navigate(['view', row.id], { relativeTo: this.route });
  }

  onEdit(row: FamilyListInterface) {
    this.router.navigate(['edit', row.id], { relativeTo: this.route });
  }

  onDelete(row: FamilyListInterface) {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '400px',
      data: {
        title: 'Delete Family',
        message: `Are you sure you want to delete "${row.lastName}"?`,
        confirmText: 'Delete',
        cancelText: 'Cancel'
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.familyFacade.deleteFamily(row.id);
      }
    });
  }
}
