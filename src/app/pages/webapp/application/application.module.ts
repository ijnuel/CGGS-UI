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
import { ApplicationComponent } from './application.component';
import { SharedModule } from '../../../shared/shared.module';
import { CreateUpdateApplicationComponent } from './create-update-application/create-update-application.component';
import { ApplicationBulkDialogComponent } from './enrol-applications-dialog.component';
import { ViewApplicationComponent } from './view-application/view-application.component';

const routes: Routes = [
    {
        path: '',
        component: ApplicationComponent,
    },

    {
        path: 'create',
        component: CreateUpdateApplicationComponent,
    },

    {
        path: 'edit/:id',
        component: CreateUpdateApplicationComponent,
    },

    {
        path: 'view/:id',
        component: ViewApplicationComponent,
    },
];

@NgModule({
    declarations: [ApplicationComponent, CreateUpdateApplicationComponent, ViewApplicationComponent, ApplicationBulkDialogComponent],
    imports: [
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
    ],
    providers: [provideAppDateAdapter()],
})
export class ApplicationModule { }