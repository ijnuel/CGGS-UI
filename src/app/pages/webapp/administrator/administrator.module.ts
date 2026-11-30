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
import { AdministratorComponent } from './administrator.component';
import { SharedModule } from '../../../shared/shared.module';
import { CreateUpdateAdministratorComponent } from './create-update-administrator/create-update-administrator.component';
import { ViewAdministratorComponent } from './view-administrator/view-administrator.component';

const routes: Routes = [
    {
        path: '',
        component: AdministratorComponent,
    },

    {
        path: 'create',
        component: CreateUpdateAdministratorComponent,
    },

    {
        path: 'edit/:id',
        component: CreateUpdateAdministratorComponent,
    },

    {
        path: 'view/:id',
        component: ViewAdministratorComponent,
    },
];

@NgModule({
    declarations: [AdministratorComponent, CreateUpdateAdministratorComponent, ViewAdministratorComponent],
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
        MatProgressSpinnerModule,
    ],
    providers: [provideAppDateAdapter()],
})
export class AdministratorModule { }