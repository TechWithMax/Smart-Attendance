export default function Employees() {
  const { user } = useAuth();

  const [search, setSearch] =
    useState('');

  const [page, setPage] =
    useState(1);

  const [editing, setEditing] =
    useState(null);

  const [credentials, setCredentials] =
    useState(null);

  const [importing, setImporting] =
    useState(false);

  const debouncedSearch =
    useDebounce(search);

  const {
    data,
    loading,
    error,
    reload,
  } = useEmployees(
    debouncedSearch,
    page
  );

  const handleEdit =
    useCallback(
      (employee) => {
        setEditing(
          mapEmployeeToForm(employee)
        );
      },
      []
    );

  return (
    <>
      <PageHeader
        title="Employees"
        subtitle="Manage employees and attendance."
      >
        ...
      </PageHeader>

      <Alert>{error}</Alert>

      {loading ? (
        <SkeletonTable />
      ) : (
        <table>
          {data.items.map(
            (employee) => (
              <EmployeeRow
                key={employee.id}
                employee={employee}
                onEdit={handleEdit}
                
              />
            )
          )}
        </table>
      )}

      {editing && (
        <UserForm
          
        />
      )}

      {credentials && (
        <CredentialsModal
          
        />
      )}
    </>
  );
}

