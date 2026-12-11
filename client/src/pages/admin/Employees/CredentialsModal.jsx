import Icon from '../../../components/Icon.jsx';
import {
  Alert,
  Modal,
} from '../../../components/ui.jsx';

import {
  downloadCredentials,
} from './employee.utils.js';

export default function CredentialsModal({
  rows,
  onClose,
}) {
  return (
    <Modal
      title="Temporary passwords"
      onClose={onClose}
    >
      <div className="stack">
        <Alert kind="warn">
          These passwords are shown only once.
        </Alert>

        {rows.length > 1 && (
          <button
            className="secondary"
            onClick={() =>
              downloadCredentials(rows)
            }
          >
            <Icon
              name="download"
              size={18}
            />
            Download CSV
          </button>
        )}

        {rows.map((user) => (
          <div key={user.email}>
            <div className="small muted">
              {user.email}
            </div>

            <div className="tmp">
              {user.temporaryPassword}
            </div>
          </div>
        ))}

        <button
          onClick={onClose}
          style={{ width: '100%' }}
        >
          Done
        </button>
      </div>
    </Modal>
  );
}