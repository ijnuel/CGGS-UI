import { Component, OnDestroy } from '@angular/core';
import { ApplicationBulkDialogComponent } from './enrol-applications-dialog.component';
import { TableBulkActionInterface } from '../../../types/table';
import { Router, ActivatedRoute } from '@angular/router';
import { Observable, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { Actions, ofType } from '@ngrx/effects';
import { ApplicationFacade } from '../../../store/application/application.facade';
import * as ApplicationAction from '../../../store/application/application.actions';
import { ApplicationListInterface } from '../../../types/application';
import { PaginatedResponseInterface, PageQueryInterface } from '../../../types';
import { TableHeaderInterface } from '../../../types/table';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialogComponent } from '../../../shared/confirm-dialog/confirm-dialog.component';
import { ToastNotificationService, NotificationTypeEnums } from '../../../services/toast-notification.service';
import { tableHeader } from './table-header';

@Component({
  selector: 'app-application',
  templateUrl: './application.component.html',
  styleUrls: ['./application.component.scss'],
})
export class ApplicationComponent implements OnDestroy {
  private destroy$ = new Subject<void>();
  applicationList$: Observable<PaginatedResponseInterface<ApplicationListInterface[]> | null>;
  loading$: Observable<boolean>;
  tableHeaderData: TableHeaderInterface[] = tableHeader;
  private lastQuery: PageQueryInterface = { start: 0, recordsPerPage: 10, pageIndex: 0 };

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private applicationFacade: ApplicationFacade,
    private actions$: Actions,
    private dialog: MatDialog,
    private toastService: ToastNotificationService
  ) {
    this.applicationList$ = this.applicationFacade.applicationList$;
    this.loading$ = this.applicationFacade.loading$;

    this.actions$.pipe(
      ofType(ApplicationAction.deleteApplicationSuccess),
      takeUntil(this.destroy$)
    ).subscribe(() => {
      this.toastService.openToast('Application deleted successfully', NotificationTypeEnums.SUCCESS);
      this.applicationFacade.getApplicationList(this.lastQuery);
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  onQueryChange(query: PageQueryInterface) {
    this.lastQuery = {
      ...query,
      nestedProperties: [{ name: 'family' }, { name: 'classLevel', innerNestedProperties: [{ name: 'programmeType' }] }],
    } as PageQueryInterface;
    this.applicationFacade.getApplicationList(this.lastQuery);
  }

  readonly applicationBulkActions: TableBulkActionInterface[] = [
    { key: 'Approve', label: 'Approve', icon: 'check_circle' },
    { key: 'Reject', label: 'Reject', icon: 'block' },
    { key: 'Enroll', label: 'Enrol into class', icon: 'school' },
  ];

  onBulkAction(event: { key: string; rows: any[] }) {
    this.dialog.open(ApplicationBulkDialogComponent, {
      width: '520px',
      data: { action: event.key, applicationIds: event.rows.map((r) => r.id) },
    }).afterClosed().subscribe((changed) => { if (changed) this.onRefresh(); });
  }

  onRefresh() {
    this.applicationFacade.getApplicationList(this.lastQuery);
  }

  onView(row: ApplicationListInterface) {
    this.router.navigate(['view', row.id], { relativeTo: this.route });
  }

  onEdit(row: ApplicationListInterface) {
    this.router.navigate(['edit', row.id], { relativeTo: this.route });
  }

  onDelete(row: ApplicationListInterface) {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '400px',
      data: {
        title: 'Delete Application',
        message: `Are you sure you want to delete "${row.lastName}"?`,
        confirmText: 'Delete',
        cancelText: 'Cancel'
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.applicationFacade.deleteApplication(row.id);
      }
    });
  }
}
