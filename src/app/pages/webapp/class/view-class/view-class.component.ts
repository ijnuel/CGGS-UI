import { Component, OnInit, OnDestroy } from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { combineLatest, Observable, Subject } from 'rxjs';
import { map, takeUntil, first, filter } from 'rxjs/operators';
import { FormBuilder, FormGroup, FormControl, Validators } from '@angular/forms';
import { ClassFacade } from '../../../../store/class/class.facade';
import { SessionFacade } from '../../../../store/session/session.facade';
import { StudentClassFacade } from '../../../../store/student-class/student-class.facade';
import { StudentFacade } from '../../../../store/student/student.facade';
import { ProgrammeTypeStreamFacade } from '../../../../store/programme-type-stream/programme-type-stream.facade';
import {
  SessionListInterface, StudentClassListInterface, StudentListInterface,
  PaginatedResponseInterface, PageQueryInterface, ClassListInterface,
  ProgrammeTypeStreamListInterface,
} from '../../../../types';
import { TableHeaderInterface, TableBulkActionInterface } from '../../../../types/table';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialogComponent } from '../../../../shared/confirm-dialog/confirm-dialog.component';
import { ToastNotificationService, NotificationTypeEnums } from '../../../../services/toast-notification.service';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../../environments/environment';
import { GenericResponseInterface } from '../../../../types';

interface EnrolmentResultInterface {
  studentId: string;
  name: string;
  status: 'Added' | 'Moved' | 'Updated' | 'Skipped';
  message: string | null;
}

@Component({
  selector: 'app-view-class',
  templateUrl: './view-class.component.html',
  styleUrls: ['./view-class.component.scss'],
})
export class ViewClassComponent implements OnInit, OnDestroy {
  class$: Observable<ClassListInterface | null>;
  sessions$: Observable<SessionListInterface[] | null>;
  studentClassList$: Observable<PaginatedResponseInterface<StudentClassListInterface[]> | null>;
  studentClassListDisplayed$: Observable<PaginatedResponseInterface<(StudentClassListInterface & { streamName: string })[]> | null>;
  allStudents$: Observable<StudentListInterface[] | null>;
  loading$: Observable<boolean>;
  studentClassLoading$: Observable<boolean>;
  studentsLoading$: Observable<boolean>;

  tableHeaderData: TableHeaderInterface[] = [];

  showEditStreamDialog = false;
  editingStudentClass: StudentClassListInterface | null = null;
  editStreamForm: FormGroup<{ streamId: FormControl<string | null> }>;

  selectedSessionId: string = '';
  selectedClassId: string = '';
  showAddStudentDialog = false;
  // Add-students dialog: several students can be picked and added at once
  studentSearch = '';
  pickedStudentIds = new Set<string>();
  addingStudents = false;
  enrolmentResults: EnrolmentResultInterface[] | null = null;
  private studentsWithoutClass: StudentListInterface[] = [];

  // Move / change stream for ticked students
  moveMode: 'move' | 'stream' | null = null;
  moveRows: StudentClassListInterface[] = [];
  moveClasses: ClassListInterface[] = [];
  readonly moveClassControl = new FormControl<string | null>(null);
  readonly moveStreamControl = new FormControl<string | null>(null);
  moving = false;
  moveResults: EnrolmentResultInterface[] | null = null;
  classLabel = (c: ClassListInterface): string =>
    [c.classLevel?.name, c.classLevel?.level, c.name].filter(p => p !== undefined && p !== null && p !== '').join(' ');

  currentClass: ClassListInterface | null = null;
  private sessionList: SessionListInterface[] = [];
  allStreams: ProgrammeTypeStreamListInterface[] = [];
  availableStreams: ProgrammeTypeStreamListInterface[] = [];

  pageQuery: PageQueryInterface = { start: 0, recordsPerPage: 10, pageIndex: 0 };

  sessionForm: FormGroup<{ sessionId: FormControl<string | null> }>;
  studentForm: FormGroup<{ studentId: FormControl<string | null>; streamId: FormControl<string | null> }>;

  getStudentLabelFn = (s: StudentListInterface): string =>
    [s.firstName, s.middleName, s.lastName].filter(Boolean).join(' ') || s.studentNo || s.id;

  private destroy$ = new Subject<void>();

  constructor(
    private route: ActivatedRoute,
    private fb: FormBuilder,
    private classFacade: ClassFacade,
    private sessionFacade: SessionFacade,
    private studentClassFacade: StudentClassFacade,
    private studentFacade: StudentFacade,
    private programmeTypeStreamFacade: ProgrammeTypeStreamFacade,
    private dialog: MatDialog,
    private toastService: ToastNotificationService,
    private location: Location,
    private http: HttpClient,
  ) {
    this.class$ = this.classFacade.classAll$.pipe(map(classes => classes?.[0] ?? null));
    this.sessions$ = this.sessionFacade.sessionAll$;
    this.studentClassList$ = this.studentClassFacade.studentClassList$;
    this.allStudents$ = this.studentFacade.studentsWithoutClass$;
    this.loading$ = this.studentClassFacade.loading$;
    this.studentClassLoading$ = this.studentClassFacade.loading$;
    this.studentsLoading$ = this.studentFacade.loading$;

    this.sessionForm = this.fb.group({ sessionId: [''] });
    this.studentForm = this.fb.group({
      studentId: ['', Validators.required],
      streamId: [null as string | null],
    });
    this.editStreamForm = this.fb.group({ streamId: [null as string | null, Validators.required] });

    this.studentClassListDisplayed$ = combineLatest([
      this.studentClassFacade.studentClassList$,
      this.programmeTypeStreamFacade.programmeTypeStreamAll$,
    ]).pipe(
      map(([list, streams]) => {
        if (!list) return null;
        const nameMap = new Map((streams ?? []).map(s => [s.id, s.name]));
        return {
          ...list,
          data: list.data.map(sc => ({ ...sc, streamName: sc.streamId ? (nameMap.get(sc.streamId) ?? '') : '' })),
        };
      })
    );
  }

  ngOnInit() {
    const classId = this.route.snapshot.params['id'];
    if (classId) {
      this.selectedClassId = classId;
      this.classFacade.getClassAll({
        queryProperties: [{ name: 'id', value: classId }],
        nestedProperties: [{ name: 'classLevel', innerNestedProperties: [{ name: 'programmeType' }] }]
      });
    }

    this.sessionFacade.getSessionAll();
    this.programmeTypeStreamFacade.getProgrammeTypeStreamAll();

    // A stream picked for one class may not exist in the next one chosen
    this.moveClassControl.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(() => this.moveStreamControl.reset());

    this.allStudents$.pipe(takeUntil(this.destroy$)).subscribe(students => {
      this.studentsWithoutClass = students ?? [];
    });

    this.class$.pipe(takeUntil(this.destroy$)).subscribe(cls => {
      this.currentClass = cls;
      this.refreshAvailableStreams();
    });

    this.programmeTypeStreamFacade.programmeTypeStreamAll$.pipe(takeUntil(this.destroy$)).subscribe(streams => {
      this.allStreams = streams ?? [];
      this.refreshAvailableStreams();
    });

    this.sessions$.pipe(takeUntil(this.destroy$)).subscribe(sessions => {
      if (sessions) {
        this.sessionList = sessions;
        const currentSession = sessions.find(s => s.isCurrent);
        if (currentSession && !this.selectedSessionId) {
          this.sessionForm.patchValue({ sessionId: currentSession.id });
          this.selectedSessionId = currentSession.id;
          this.loadStudentsInClass();
        }
      }
    });
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  get sessionFormControl() { return this.sessionForm.controls; }
  get studentFormControl() { return this.studentForm.controls; }

  get currentClassName(): string {
    const c = this.currentClass;
    return c ? [c.classLevel?.name, c.classLevel?.level, c.name].filter((p) => p !== undefined && p !== null && p !== '').join(' ') : '';
  }

  get selectedSessionName(): string {
    return this.sessionList.find((s) => s.id === this.selectedSessionId)?.name ?? '';
  }

  // Rebuilt only when the class's streams change, so the table keeps the same buttons between checks
  enrolmentBulkActions: TableBulkActionInterface[] = [{ key: 'move', label: 'Move to class', icon: 'swap_horiz' }];

  // Streams of the class the students end up in
  get moveStreams(): ProgrammeTypeStreamListInterface[] {
    const programId = this.moveMode === 'move'
      ? this.moveClasses.find(c => c.id === this.moveClassControl.value)?.classLevel?.programmeTypeId
      : this.currentClass?.classLevel?.programmeTypeId;
    return programId ? this.allStreams.filter(s => s.programTypeId === programId) : [];
  }

  get canSubmitMove(): boolean {
    if (this.moveMode === 'move') return !!this.moveClassControl.value && (this.moveStreams.length === 0 || !!this.moveStreamControl.value);
    return !!this.moveStreamControl.value;
  }

  get moveDone(): number { return this.moveResults?.filter(r => r.status === 'Moved' || r.status === 'Updated').length ?? 0; }
  get moveSkipped(): EnrolmentResultInterface[] { return this.moveResults?.filter(r => r.status === 'Skipped') ?? []; }

  openMove(event: { key: string; rows: StudentClassListInterface[] }) {
    this.moveMode = event.key === 'stream' ? 'stream' : 'move';
    this.moveRows = event.rows;
    this.moveResults = null;
    this.moveClassControl.reset();
    this.moveStreamControl.reset();
    if (this.moveMode === 'move' && this.moveClasses.length === 0) {
      this.http.post<GenericResponseInterface<ClassListInterface[]>>(
        `${environment.baseUrl}/Class/GetAll`,
        { nestedProperties: [{ name: 'classLevel', innerNestedProperties: [{ name: 'programmeType' }] }] },
        { withCredentials: true },
      ).subscribe(res => {
        this.moveClasses = (res.entity ?? []).filter(c => c.id !== this.selectedClassId)
          .sort((a, b) => this.classLabel(a).localeCompare(this.classLabel(b), undefined, { numeric: true }));
      });
    }
  }

  closeMove() {
    this.moveMode = null;
    this.moveRows = [];
    this.moveResults = null;
  }

  submitMove() {
    if (!this.canSubmitMove) return;
    this.moving = true;
    this.http.post<GenericResponseInterface<EnrolmentResultInterface[]>>(
      `${environment.baseUrl}/StudentClass/UpdateEnrolments`,
      {
        studentClassIds: this.moveRows.map(r => r.id),
        classId: this.moveMode === 'move' ? this.moveClassControl.value : null,
        streamId: this.moveStreamControl.value || null,
      },
      { withCredentials: true },
    ).subscribe({
      next: (res) => {
        this.moving = false;
        this.moveResults = res.entity ?? [];
        if (this.moveDone > 0) {
          this.toastService.openToast(`${this.moveDone} student${this.moveDone === 1 ? '' : 's'} ${this.moveMode === 'move' ? 'moved' : 'updated'}`, NotificationTypeEnums.SUCCESS);
          this.loadStudentsInClass();
        }
        if (this.moveSkipped.length === 0) this.closeMove();
      },
      error: () => (this.moving = false),
    });
  }

  get showStreamEdit() { return this.availableStreams.length > 0; }

  private refreshAvailableStreams() {
    const programTypeId = this.currentClass?.classLevel?.programmeTypeId;
    this.availableStreams = programTypeId
      ? this.allStreams.filter(s => s.programTypeId === programTypeId)
      : [];

    if (this.availableStreams.length > 0) {
      this.studentForm.controls.streamId.setValidators(Validators.required);
    } else {
      this.studentForm.controls.streamId.clearValidators();
      this.studentForm.controls.streamId.setValue(null, { emitEvent: false });
    }
    this.studentForm.controls.streamId.updateValueAndValidity({ emitEvent: false });
    this.enrolmentBulkActions = [
      { key: 'move', label: 'Move to class', icon: 'swap_horiz' },
      ...(this.availableStreams.length > 0 ? [{ key: 'stream', label: 'Change stream', icon: 'call_split' }] : []),
    ];
    this.rebuildTableHeaders();
  }

  private rebuildTableHeaders() {
    this.tableHeaderData = [
      { name: 'Student No', key: 'studentNo', nestedKey: 'student.studentNo', sortable: true, filterable: true, type: 'text', align: 'left' },
      { name: 'First Name', key: 'firstName', nestedKey: 'student.firstName', sortable: true, filterable: true, type: 'text', align: 'left' },
      { name: 'Last Name', key: 'lastName', nestedKey: 'student.lastName', sortable: true, filterable: true, type: 'text', align: 'left' },
      { name: 'Email', key: 'email', nestedKey: 'student.email', sortable: true, filterable: true, type: 'text', align: 'left' },
      { name: 'Stream', key: 'streamName', sortable: false, filterable: false, type: 'text', align: 'left', format: (v: string) => v || '—' },
    ];
  }

  onSessionChange(sessionId: string) {
    this.selectedSessionId = sessionId;
    this.loadStudentsInClass();
  }

  loadStudentsInClass() {
    if (this.selectedSessionId) {
      this.studentClassFacade.getStudentClassList({
        ...this.pageQuery,
        nestedProperties: [{ name: 'student' }],
        queryProperties: [
          { name: 'sessionId', value: this.selectedSessionId },
          { name: 'classId', value: this.selectedClassId },
        ]
      });
    }
  }

  onQueryChange(query: PageQueryInterface) {
    this.pageQuery = {
      ...query,
      nestedProperties: [{ name: 'student' }],
      queryProperties: [
        { name: 'sessionId', value: this.selectedSessionId },
        { name: 'classId', value: this.selectedClassId },
        ...(query.queryProperties ?? []).filter(p => p.name !== 'sessionId' && p.name !== 'classId'),
      ],
    };
    this.studentClassFacade.getStudentClassList(this.pageQuery);
  }

  onRefresh() { this.loadStudentsInClass(); }
  onView(_row: StudentClassListInterface) {}

  onEdit(row: StudentClassListInterface) {
    this.editingStudentClass = row;
    this.editStreamForm.patchValue({ streamId: row.streamId ?? null });
    this.showEditStreamDialog = true;
  }

  cancelEditStream() {
    this.showEditStreamDialog = false;
    this.editingStudentClass = null;
    this.editStreamForm.reset();
  }

  saveStreamEdit() {
    this.editStreamForm.markAllAsTouched();
    if (!this.editStreamForm.valid || !this.editingStudentClass) return;
    this.studentClassFacade.updateStudentClass({
      id: this.editingStudentClass.id,
      studentId: this.editingStudentClass.studentId,
      classId: this.editingStudentClass.classId,
      sessionId: this.editingStudentClass.sessionId,
      streamId: this.editStreamForm.value.streamId ?? undefined,
    });
    this.studentClassFacade.updateSuccess$.pipe(
      filter(s => s === true), first(), takeUntil(this.destroy$)
    ).subscribe(() => {
      this.toastService.openToast('Stream updated successfully', NotificationTypeEnums.SUCCESS);
      this.cancelEditStream();
      this.loadStudentsInClass();
    });
  }

  onDelete(row: StudentClassListInterface) {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '400px',
      data: {
        title: 'Remove Student from Class',
        message: 'Are you sure you want to remove this student from the class?',
        confirmText: 'Remove',
        cancelText: 'Cancel',
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result && row.id) {
        this.studentClassFacade.deleteStudentClass(row.id);
        this.studentClassFacade.deleteSuccess$.pipe(
          filter(s => s === true), first(), takeUntil(this.destroy$)
        ).subscribe(() => {
          this.toastService.openToast('Student removed from class successfully', NotificationTypeEnums.SUCCESS);
          this.loadStudentsInClass();
        });
      }
    });
  }

  showAddStudent() {
    this.showAddStudentDialog = true;
    this.studentForm.reset();
    this.studentSearch = '';
    this.pickedStudentIds.clear();
    this.enrolmentResults = null;
    this.studentsWithoutClass = [];
    this.studentFacade.getStudentsWithoutClass(this.selectedSessionId);
  }

  hideAddStudent() {
    this.showAddStudentDialog = false;
    this.studentForm.reset();
    this.pickedStudentIds.clear();
    this.enrolmentResults = null;
  }

  // Students without a class this session, narrowed by the search box
  get filteredStudents(): StudentListInterface[] {
    const q = this.studentSearch.trim().toLowerCase();
    return this.studentsWithoutClass.filter(s =>
      !q || this.getStudentLabelFn(s).toLowerCase().includes(q) || (s.studentNo ?? '').toLowerCase().includes(q));
  }

  togglePicked(id: string) {
    if (this.pickedStudentIds.has(id)) this.pickedStudentIds.delete(id);
    else this.pickedStudentIds.add(id);
  }

  get allShownPicked(): boolean {
    const shown = this.filteredStudents;
    return shown.length > 0 && shown.every(s => this.pickedStudentIds.has(s.id));
  }

  toggleAllShown() {
    const shown = this.filteredStudents;
    if (this.allShownPicked) shown.forEach(s => this.pickedStudentIds.delete(s.id));
    else shown.forEach(s => this.pickedStudentIds.add(s.id));
  }

  get addedCount(): number {
    return this.enrolmentResults?.filter(r => r.status === 'Added').length ?? 0;
  }

  get skippedResults(): EnrolmentResultInterface[] {
    return this.enrolmentResults?.filter(r => r.status === 'Skipped') ?? [];
  }

  addStudentToClass() {
    if (this.pickedStudentIds.size === 0) {
      this.toastService.openToast('Select at least one student', NotificationTypeEnums.WARNING);
      return;
    }
    if (this.availableStreams.length > 0 && !this.studentForm.controls.streamId.value) {
      this.studentForm.controls.streamId.markAsTouched();
      return;
    }
    if (!this.selectedSessionId || !this.selectedClassId) return;

    this.addingStudents = true;
    this.http.post<GenericResponseInterface<EnrolmentResultInterface[]>>(
      `${environment.baseUrl}/StudentClass/AddStudentsToClass`,
      {
        classId: this.selectedClassId,
        sessionId: this.selectedSessionId,
        streamId: this.studentForm.controls.streamId.value || null,
        studentIds: [...this.pickedStudentIds],
      },
      { withCredentials: true },
    ).subscribe({
      next: (res) => {
        this.addingStudents = false;
        this.enrolmentResults = res.entity ?? [];
        const added = this.addedCount;
        if (added > 0) {
          this.toastService.openToast(`${added} student${added === 1 ? '' : 's'} added to the class`, NotificationTypeEnums.SUCCESS);
          this.loadStudentsInClass();
          // Refresh the list so students just added drop out of it
          this.pickedStudentIds.clear();
          this.studentFacade.getStudentsWithoutClass(this.selectedSessionId);
        }
        if (this.skippedResults.length === 0) this.hideAddStudent();
      },
      error: () => (this.addingStudents = false),
    });
  }

  goBack(): void { this.location.back(); }
}
