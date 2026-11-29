import { Component, OnDestroy, OnInit } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { FormControl } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { filter, take, takeUntil } from 'rxjs/operators';
import { SchoolTermSessionFacade } from '../../../../store/school-term-session/school-term-session.facade';
import { GenericResponseInterface, SchoolTermSessionListInterface } from '../../../../types';
import { ConfirmDialogComponent } from '../../../../shared/confirm-dialog/confirm-dialog.component';
import { NotificationTypeEnums, ToastNotificationService } from '../../../../services/toast-notification.service';
import { asUtc } from '../../../../shared/support-sign-in/support-sign-in.component';
import { environment } from '../../../../../environments/environment';
import { downloadBlob } from '../../../../services/helper.service';

interface ClassPublicationInterface {
  classId: string;
  className: string;
  level: number;
  students: number;
  subjects: number;
  isPublished: boolean;
  publishedAt: string | null;
}

// Publish or unpublish a term's results for several classes at once. Students and families only
// see a class's results once they are published.
@Component({
  selector: 'app-publish-results',
  templateUrl: './publish-results.component.html',
})
export class PublishResultsComponent implements OnInit, OnDestroy {
  readonly asUtc = asUtc;
  readonly termControl = new FormControl<string>('', { nonNullable: true });
  termSessions: SchoolTermSessionListInterface[] = [];
  classes: ClassPublicationInterface[] = [];
  picked = new Set<string>();
  loading = false;
  saving = false;
  downloading = false;
  hideOverallPosition = false;
  search = '';

  getTermLabel = (ts: SchoolTermSessionListInterface): string =>
    `${ts.session?.name ?? ''} - ${ts.termString ?? `Term ${ts.term}`}`;

  private destroy$ = new Subject<void>();

  constructor(
    private http: HttpClient,
    private dialog: MatDialog,
    private toast: ToastNotificationService,
    private schoolTermSessionFacade: SchoolTermSessionFacade,
  ) {}

  ngOnInit(): void {
    this.schoolTermSessionFacade.getSchoolTermSessionAll({ nestedProperties: [{ name: 'session' }] });
    this.schoolTermSessionFacade.schoolTermSessionAll$.pipe(takeUntil(this.destroy$)).subscribe((list) => (this.termSessions = list ?? []));
    this.schoolTermSessionFacade.schoolTermSessionAll$.pipe(
      filter((list) => !!list && list.length > 0), take(1), takeUntil(this.destroy$),
    ).subscribe((list) => {
      const current = list!.find((t) => t.isCurrent) ?? list![0];
      this.termControl.setValue(current.id);
    });
    this.termControl.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(() => this.load());
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  load(): void {
    const termId = this.termControl.value;
    this.picked.clear();
    if (!termId) { this.classes = []; return; }
    this.loading = true;
    this.http.get<GenericResponseInterface<ClassPublicationInterface[]>>(
      `${environment.baseUrl}/SchoolTermSession/GetResultPublications`,
      { params: new HttpParams().set('schoolTermSessionId', termId), withCredentials: true },
    ).subscribe({
      next: (res) => { this.classes = res.entity ?? []; this.loading = false; },
      error: () => { this.classes = []; this.loading = false; },
    });
  }

  get shown(): ClassPublicationInterface[] {
    const q = this.search.trim().toLowerCase();
    return q ? this.classes.filter((c) => c.className.toLowerCase().includes(q)) : this.classes;
  }

  get publishedCount(): number {
    return this.classes.filter((c) => c.isPublished).length;
  }

  toggle(id: string): void {
    if (this.picked.has(id)) this.picked.delete(id);
    else this.picked.add(id);
  }

  get allShownPicked(): boolean {
    return this.shown.length > 0 && this.shown.every((c) => this.picked.has(c.classId));
  }

  toggleAllShown(): void {
    if (this.allShownPicked) this.shown.forEach((c) => this.picked.delete(c.classId));
    else this.shown.forEach((c) => this.picked.add(c.classId));
  }

  // Report cards for the selected classes (at most 15 per download), zipped
  downloadReportCards(): void {
    const classIds = this.classes.filter((c) => this.picked.has(c.classId)).map((c) => c.classId);
    if (classIds.length > 15) {
      this.toast.openToast('Choose at most 15 classes per download', NotificationTypeEnums.WARNING);
      return;
    }
    this.downloading = true;
    this.toast.openToast('Preparing report cards… this can take a while for several classes', NotificationTypeEnums.INFO);
    this.http.post(`${environment.baseUrl}/Result/DownloadClassResults`,
      { schoolTermSessionId: this.termControl.value, classIds, hideOverallPosition: this.hideOverallPosition },
      { responseType: 'blob', withCredentials: true },
    ).subscribe({
      next: (blob) => {
        this.downloading = false;
        const term = this.termSessions.find((t) => t.id === this.termControl.value);
        downloadBlob(blob, `Report cards - ${term ? this.getTermLabel(term) : 'term'}`.replace(/[\\/:*?"<>|]/g, '-') + '.zip');
      },
      error: () => (this.downloading = false),
    });
  }

  // Picked classes whose state the action would change
  private target(publish: boolean): ClassPublicationInterface[] {
    return this.classes.filter((c) => this.picked.has(c.classId) && c.isPublished !== publish);
  }

  get toPublish(): number { return this.target(true).length; }
  get toUnpublish(): number { return this.target(false).length; }

  apply(publish: boolean): void {
    const classes = this.target(publish);
    if (!classes.length) return;
    const noSubjects = publish ? classes.filter((c) => c.subjects === 0).length : 0;
    const n = classes.length;
    this.dialog.open(ConfirmDialogComponent, {
      width: '440px',
      data: {
        title: publish ? 'Publish results' : 'Unpublish results',
        message: publish
          ? `Publish this term's results for ${n} class${n === 1 ? '' : 'es'}? Their students and families will be able to see results and report cards, and scores can no longer be edited.`
            + (noSubjects ? ` ${noSubjects} of them have no subjects set up for this term.` : '')
          : `Unpublish this term's results for ${n} class${n === 1 ? '' : 'es'}? Students and families will no longer see them, and scores can be edited again.`,
        confirmText: publish ? 'Publish' : 'Unpublish',
        cancelText: 'Cancel',
      },
    }).afterClosed().subscribe((ok) => {
      if (!ok) return;
      this.saving = true;
      this.http.put<GenericResponseInterface<string[]>>(
        `${environment.baseUrl}/SchoolTermSession/${publish ? 'PublishResults' : 'UnpublishResults'}`,
        { schoolTermSessionId: this.termControl.value, classIds: classes.map((c) => c.classId) },
        { withCredentials: true },
      ).subscribe({
        next: () => {
          this.saving = false;
          this.toast.openToast(`Results ${publish ? 'published' : 'unpublished'} for ${n} class${n === 1 ? '' : 'es'}`, NotificationTypeEnums.SUCCESS);
          this.load();
        },
        error: () => (this.saving = false),
      });
    });
  }
}
