import { Component, OnDestroy } from '@angular/core';
import { BulkUserActionsService } from '../../../shared/bulk-user-actions/bulk-user-actions.service';
import { TableBulkActionInterface } from '../../../types/table';
import { Router, ActivatedRoute } from '@angular/router';
import { Observable, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { Actions, ofType } from '@ngrx/effects';
import { AdministratorFacade } from '../../../store/administrator/administrator.facade';
import * as AdministratorAction from '../../../store/administrator/administrator.actions';
import { AdministratorListInterface } from '../../../types/administrator';
import { PaginatedResponseInterface, PageQueryInterface } from '../../../types';
import { TableHeaderInterface, TableActionInterface } from '../../../types/table';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialogComponent } from '../../../shared/confirm-dialog/confirm-dialog.component';
import { RoleDialogComponent, RoleDialogData } from '../../../shared/role-dialog/role-dialog.component';
import { RoleFacade } from '../../../store/role/role.facade';
import * as RoleAction from '../../../store/role/role.actions';
import { ToastNotificationService, NotificationTypeEnums } from '../../../services/toast-notification.service';
import { tableHeader } from './table-header';

@Component({
  selector: 'app-administrator',
  templateUrl: './administrator.component.html',
  styleUrls: ['./administrator.component.scss'],
})
export class AdministratorComponent implements OnDestroy {
  private destroy$ = new Subject<void>();
  administratorList$: Observable<PaginatedResponseInterface<AdministratorListInterface[]> | null>;
  loading$: Observable<boolean>;
  tableHeaderData: TableHeaderInterface[] = tableHeader;
  private lastQuery: PageQueryInterface = { start: 0, recordsPerPage: 10, pageIndex: 0 };

  roleActions: TableActionInterface[] = [
    {
      key: 'assign-role',
      label: 'Assign Role',
      icon: 'person_add',
      iconClass: '!text-green-600',
    },
    {
      key: 'remove-role',
      label: 'Remove Role',
      icon: 'person_remove',
      iconClass: '!text-orange-500',
    },
  ];

  // Account actions for ticked rows: assign a role, and (super admins) reset passwords
  bulkUserActions$: Observable<TableBulkActionInterface[]> = this.bulkUserActions.actions$();

  onBulkAction(event: { key: string; rows: any[] }) {
    this.bulkUserActions.handle(event.key, event.rows.map((row: any) => ({
      userId: row.userId,
      name: [row.firstName, row.lastName].filter(Boolean).join(' '),
    })));
  }

  constructor(
    private bulkUserActions: BulkUserActionsService,
    private router: Router,
    private route: ActivatedRoute,
    private administratorFacade: AdministratorFacade,
    private roleFacade: RoleFacade,
    private actions$: Actions,
    private dialog: MatDialog,
    private toastService: ToastNotificationService
  ) {
    this.administratorList$ = this.administratorFacade.administratorList$;
    this.loading$ = this.administratorFacade.loading$;

    this.actions$.pipe(
      ofType(AdministratorAction.deleteAdministratorSuccess),
      takeUntil(this.destroy$)
    ).subscribe(() => {
      this.toastService.openToast('Administrator deleted successfully', NotificationTypeEnums.SUCCESS);
      this.administratorFacade.getAdministratorList(this.lastQuery);
    });

    this.actions$.pipe(
      ofType(RoleAction.assignRoleSuccess),
      takeUntil(this.destroy$)
    ).subscribe(() => {
      this.toastService.openToast('Role assigned successfully', NotificationTypeEnums.SUCCESS);
    });

    this.actions$.pipe(
      ofType(RoleAction.removeRoleSuccess),
      takeUntil(this.destroy$)
    ).subscribe(() => {
      this.toastService.openToast('Role removed successfully', NotificationTypeEnums.SUCCESS);
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  onQueryChange(query: PageQueryInterface) {
    this.lastQuery = query;
    this.administratorFacade.getAdministratorList(query);
  }

  onRefresh() {
    this.administratorFacade.getAdministratorList(this.lastQuery);
  }

  onView(row: AdministratorListInterface) {
    this.router.navigate(['view', row.id], { relativeTo: this.route });
  }

  onEdit(row: AdministratorListInterface) {
    this.router.navigate(['edit', row.id], { relativeTo: this.route });
  }

  onDelete(row: AdministratorListInterface) {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '400px',
      data: {
        title: 'Delete Administrator',
        message: `Are you sure you want to delete "${row.firstName} ${row.lastName}"?`,
        confirmText: 'Delete',
        cancelText: 'Cancel'
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.administratorFacade.deleteAdministrator(row.id);
      }
    });
  }

  onCustomAction(event: { key: string; row: any }) {
    const row = event.row as AdministratorListInterface;
    const userName = `${row.firstName} ${row.lastName}`;

    if (event.key === 'assign-role') {
      this.openRoleDialog('assign', row.userId!, userName);
    } else if (event.key === 'remove-role') {
      this.openRoleDialog('remove', row.userId!, userName);
    }
  }

  private openRoleDialog(mode: 'assign' | 'remove', userId: string, userName: string) {
    const dialogRef = this.dialog.open(RoleDialogComponent, {
      width: '420px',
      data: {
        title: mode === 'assign' ? 'Assign Role' : 'Remove Role',
        userName,
        userId,
        mode,
      } as RoleDialogData,
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
        if (mode === 'assign') {
          this.roleFacade.assignRole(result);
        } else {
          this.roleFacade.removeRole(result);
        }
      }
    });
  }
}
