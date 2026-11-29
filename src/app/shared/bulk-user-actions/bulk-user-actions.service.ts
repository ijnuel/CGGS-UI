import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { MatDialog } from '@angular/material/dialog';
import { Observable, map } from 'rxjs';
import { AuthFacade } from '../../store/auth/auth.facade';
import { UserRolesEnum } from '../../types/auth';
import { GenericResponseInterface } from '../../types';
import { TableBulkActionInterface } from '../../types/table';
import { RoleDialogComponent, RoleDialogData } from '../role-dialog/role-dialog.component';
import { NotificationTypeEnums, ToastNotificationService } from '../../services/toast-notification.service';
import { BulkResetPasswordsDialogComponent, BulkUserRow } from './bulk-reset-passwords-dialog.component';
import { environment } from '../../../environments/environment';

interface UserRoleResult {
  userId: string;
  name: string;
  status: 'Assigned' | 'Skipped' | 'Failed';
  message: string | null;
}

// Account actions for the users ticked in a people list (students, staff, families, administrators)
@Injectable({ providedIn: 'root' })
export class BulkUserActionsService {
  constructor(
    private http: HttpClient,
    private dialog: MatDialog,
    private authFacade: AuthFacade,
    private toast: ToastNotificationService,
  ) {}

  // Table bulk actions: "Assign role" for everyone, "Reset passwords" for super admins only
  actions$(): Observable<TableBulkActionInterface[]> {
    return this.authFacade.selectedCurrentUser$.pipe(
      map((user) => [
        { key: 'assign-role', label: 'Assign role', icon: 'admin_panel_settings' },
        ...(user?.userType === UserRolesEnum.SuperAdmin ? [{ key: 'reset-passwords', label: 'Reset passwords', icon: 'lock_reset' }] : []),
      ]),
    );
  }

  // Returns true when it handled the action
  handle(key: string, users: BulkUserRow[]): boolean {
    const withAccounts = users.filter((u) => !!u.userId);
    if (key !== 'assign-role' && key !== 'reset-passwords') return false;
    if (withAccounts.length === 0) {
      this.toast.openToast('None of the selected people have a login account', NotificationTypeEnums.WARNING);
      return true;
    }
    if (key === 'reset-passwords') {
      this.dialog.open(BulkResetPasswordsDialogComponent, { width: '640px', disableClose: true, data: withAccounts });
    } else {
      this.assignRole(withAccounts);
    }
    return true;
  }

  private assignRole(users: BulkUserRow[]): void {
    const data: RoleDialogData = {
      title: 'Assign role',
      userName: `${users.length} selected ${users.length === 1 ? 'person' : 'people'}`,
      userId: '',
      mode: 'assign',
    };
    this.dialog.open(RoleDialogComponent, { width: '440px', data }).afterClosed().subscribe((picked) => {
      if (!picked?.roleId) return;
      this.http.post<GenericResponseInterface<UserRoleResult[]>>(
        `${environment.baseUrl}/Role/AssignRoleToUsers`,
        { roleId: picked.roleId, userIds: users.map((u) => u.userId) },
        { withCredentials: true },
      ).subscribe((res) => {
        const results = res.entity ?? [];
        const assigned = results.filter((r) => r.status === 'Assigned').length;
        const skipped = results.filter((r) => r.status === 'Skipped').length;
        const failed = results.filter((r) => r.status === 'Failed');
        const parts = [`Role assigned to ${assigned}`];
        if (skipped) parts.push(`${skipped} already had it`);
        if (failed.length) parts.push(`${failed.length} failed (${failed.map((f) => f.name || f.userId).join(', ')})`);
        this.toast.openToast(parts.join(' · '), failed.length ? NotificationTypeEnums.WARNING : NotificationTypeEnums.SUCCESS);
      });
    });
  }
}
