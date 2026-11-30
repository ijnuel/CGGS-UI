import { UserRolesEnum } from '../../../types/auth';

export default [
  {
    name: 'Update Results',
    icon: 'assets/icons/result-icon.svg',
    matIcon: 'edit_note',
    description: 'Enter scores on screen, or download an Excel template and import it',
    roles: [UserRolesEnum.SuperAdmin, UserRolesEnum.Admin, UserRolesEnum.Staff],
    url: '/app/result/update'
  },
  {
    name: 'View Results',
    icon: 'assets/icons/result-icon.svg',
    matIcon: 'bar_chart',
    description: 'View and print student result sheets',
    roles: [UserRolesEnum.SuperAdmin, UserRolesEnum.Admin, UserRolesEnum.Staff],
    url: '/app/result/view'
  },
  {
    name: 'My Results',
    icon: 'assets/icons/result-icon.svg',
    matIcon: 'assignment_ind',
    description: 'Results by term, subject progress and report cards',
    roles: [UserRolesEnum.Student],
    url: '/app/result/my-result'
  },
  {
    name: 'Publish Results',
    icon: 'assets/icons/result-icon.svg',
    matIcon: 'publish',
    description: "Publish or unpublish a term's results for many classes, and download their report cards",
    roles: [UserRolesEnum.SuperAdmin, UserRolesEnum.Admin],
    url: '/app/result/publish'
  },
  {
    name: 'Promote Students',
    icon: 'assets/icons/result-icon.svg',
    matIcon: 'trending_up',
    description: 'Promote or retain students based on session average scores',
    roles: [UserRolesEnum.SuperAdmin, UserRolesEnum.Admin],
    url: '/app/result/promote'
  },
];
