import Icon from '../../../components/Icon.jsx';
import { Badge } from '../../../components/ui.jsx';

export default function EmployeeRow({
  employee,
  subsidiaryName,
  onEdit,
  onResetPassword,
  onEraseFace,
  canManage = true,
}) {
  return (
    <tr>
      <td
        className="main"
        data-label="Employee"
      >
        <b>{employee.name}</b>

        {employee.role !== 'employee' && (
          <Badge kind="brand">
            {employee.role ===
            'super_admin'
              ? 'Group admin'
              : 'HR'}
          </Badge>
        )}

        <span className="sub">
          {employee.employeeId}
          {' · '}
          {employee.email}
        </span>
      </td>

      <td data-label="Subsidiary">
        {subsidiaryName || '—'}
      </td>

      <td data-label="Offices">
        {(employee.offices || []).length}
      </td>

      <td data-label="Face">
        <Badge
          kind={
            employee.faceEnrolled
              ? 'in'
              : ''
          }
        >
          {employee.faceEnrolled
            ? 'Registered'
            : 'Not yet'}
        </Badge>
      </td>

      <td data-label="Status">
        <Badge
          kind={
            employee.active
              ? 'in'
              : 'bad'
          }
        >
          {employee.active
            ? 'Active'
            : 'Disabled'}
        </Badge>
      </td>

      <td className="actions">
        {canManage && <div className="row">
          <button
            className="secondary sm"
            onClick={() =>
              onEdit(employee)
            }
          >
            <Icon
              name="edit"
              size={16}
            />
            Edit
          </button>

          <button
            className="secondary sm"
            onClick={() =>
              onResetPassword(employee)
            }
          >
            <Icon
              name="key"
              size={16}
            />
            Reset Password
          </button>

          {employee.faceEnrolled && (
            <button
              className="secondary sm"
              onClick={() =>
                onEraseFace(employee)
              }
            >
              Erase Face
            </button>
          )}
        </div>}
      </td>
    </tr>
  );
}