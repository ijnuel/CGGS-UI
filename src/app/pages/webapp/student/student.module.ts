import { provideAppDateAdapter } from '../../../shared/date/app-date-adapter';
import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Routes } from '@angular/router';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatRadioModule } from '@angular/material/radio';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDialogModule } from '@angular/material/dialog';
import { StudentComponent } from './student.component';
import { SharedModule } from '../../../shared/shared.module';
import { CreateUpdateStudentComponent } from './create-update-student/create-update-student.component';
import { StudentPhotoUploadDialogComponent } from './student-photo-upload-dialog.component';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { StudentBulkImportDialogComponent } from './create-update-student/student-bulk-import-dialog.component';
import { ViewStudentComponent } from './view-student/view-student.component';
import { StudentFeesDialogComponent } from './view-student/student-fees-dialog.component';

const routes: Routes = [
    {
        path: '',
        component: StudentComponent,
    },

    {
        path: 'create',
        component: CreateUpdateStudentComponent,
    },

    {
        path: 'edit/:id',
        component: CreateUpdateStudentComponent,
    },

    {
        path: 'view/:id',
        component: ViewStudentComponent,
    },
];

@NgModule({
    declarations: [StudentComponent, CreateUpdateStudentComponent, ViewStudentComponent, StudentFeesDialogComponent, StudentBulkImportDialogComponent, StudentPhotoUploadDialogComponent],
    imports: [
        MatProgressBarModule,
        CommonModule,
        SharedModule,
        RouterModule.forChild(routes),
        FormsModule,
        MatFormFieldModule,
        MatInputModule,
        MatIconModule,
        ReactiveFormsModule,
        MatDatepickerModule,
        MatSelectModule,
        MatRadioModule,
        MatProgressSpinnerModule,
        MatDialogModule,
    ],
    providers: [provideAppDateAdapter()],
})
export class StudentModule { }