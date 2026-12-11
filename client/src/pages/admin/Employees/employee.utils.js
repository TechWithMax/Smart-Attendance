import { downloadBlob } from '../../../csv.js';

export function mapEmployeeToForm(employee) {
  return {
    id: employee.id,
    name: employee.name,
    email: employee.email,
    employeeId: employee.employeeId,
    subsidiary: employee.subsidiary,
    offices: employee.offices,
    active: employee.active,
    role: employee.role,
  };
}

export function downloadCredentials(rows) {
  const csv = [
    'employee_id,email,temporary_password',
    ...rows.map(
      ({
        employeeId,
        email,
        temporaryPassword,
      }) =>
        `${employeeId},${email},${temporaryPassword}`
    ),
  ].join('\n');

  downloadBlob(
    new Blob([csv], {
      type: 'text/csv',
    }),
    'temporary-passwords.csv'
  );
}