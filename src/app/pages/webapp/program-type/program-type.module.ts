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
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { ProgramTypeComponent } from './program-type.component';
import { SharedModule } from '../../../shared/shared.module';
import { CreateUpdateProgramTypeComponent } from './create-update-program-type/create-update-program-type.component';
import { ViewProgramTypeComponent } from './view-program-type/view-program-type.component';
import { ProgramSetupFormDialogComponent } from './program-setup-form-dialog/program-setup-form-dialog.component';

const routes: Routes = [
    {
        path: '',
        component: ProgramTypeComponent,
    },

    {
        path: 'create',
        component: CreateUpdateProgramTypeComponent,
    },

    {
        path: 'edit/:id',
        component: CreateUpdateProgramTypeComponent,
    },

    {
        path: 'view/:id',
        component: ViewProgramTypeComponent,
    },
];

@NgModule({
    declarations: [ProgramTypeComponent, CreateUpdateProgramTypeComponent, ViewProgramTypeComponent, ProgramSetupFormDialogComponent],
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
        MatButtonModule,
        MatTooltipModule,
        MatSlideToggleModule,
    ],
    providers: [provideAppDateAdapter()],
})
export class ProgramTypeModule { }