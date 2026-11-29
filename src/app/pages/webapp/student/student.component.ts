import { Component, OnDestroy } from '@angular/core';
import { StudentPhotoUploadDialogComponent } from './student-photo-upload-dialog.component';
import { BulkUserActionsService } from '../../../shared/bulk-user-actions/bulk-user-actions.service';
import { TableBulkActionInterface } from '../../../types/table';
import { Router, ActivatedRoute } from '@angular/router';
import { Observable, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { Actions, ofType } from '@ngrx/effects';
import { StudentFacade } from '../../../store/student/student.facade';
import * as StudentAction from '../../../store/student/student.actions';
import { StudentListInterface } from '../../../types/student';
import { PaginatedResponseInterface, PageQueryInterface } from '../../../types';
import { TableHeaderInterface } from '../../../types/table';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialogComponent } from '../../../shared/confirm-dialog/confirm-dialog.component';
import { ToastNotificationService, NotificationTypeEnums } from '../../../services/toast-notification.service';
import { tableHeader } from './table-header';

@Component({
  selector: 'app-student',
  templateUrl: './student.component.html',
  styleUrls: ['./student.component.scss'],
})
export class StudentComponent implements OnDestroy {
  private destroy$ = new Subject<void>();
  studentList$: Observable<PaginatedResponseInterface<StudentListInterface[]> | null>;
  loading$: Observable<boolean>;
  tableHeaderData: TableHeaderInterface[] = tableHeader;
  private lastQuery: PageQueryInterface = { start: 0, recordsPerPage: 10, pageIndex: 0 };

  // Account actions for ticked rows: assign a role, and (super admins) reset passwords
  bulkUserActions$: Observable<TableBulkActionInterface[]> = this.bulkUserActions.actions$();

  // Many photos at once, matched to students by file name (the student number)
  openPhotoUpload() {
    this.dialog.open(StudentPhotoUploadDialogComponent, { width: '680px', disableClose: true })
      .afterClosed().subscribe((uploaded) => { if (uploaded) this.studentFacade.getStudentList(this.lastQuery); });
  }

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
    private studentFacade: StudentFacade,
    private actions$: Actions,
    private dialog: MatDialog,
    private toastService: ToastNotificationService
  ) {
    this.studentList$ = this.studentFacade.studentList$;
    this.loading$ = this.studentFacade.loading$;

    this.actions$.pipe(
      ofType(StudentAction.deleteStudentSuccess),
      takeUntil(this.destroy$)
    ).subscribe(() => {
      this.toastService.openToast('Student deleted successfully', NotificationTypeEnums.SUCCESS);
      this.studentFacade.getStudentList(this.lastQuery);
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  onQueryChange(query: PageQueryInterface) {
    this.lastQuery = query;
    this.studentFacade.getStudentList(query);
  }

  onView(row: StudentListInterface) {
    this.router.navigate(['view', row.id], { relativeTo: this.route });
  }

  onEdit(row: StudentListInterface) {
    this.router.navigate(['edit', row.id], { relativeTo: this.route });
  }

  onDelete(row: StudentListInterface) {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '400px',
      data: {
        title: 'Delete Student',
        message: `Are you sure you want to delete "${row.firstName} ${row.lastName}"?`,
        confirmText: 'Delete',
        cancelText: 'Cancel'
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.studentFacade.deleteStudent(row.id);
      }
    });
  }
}
