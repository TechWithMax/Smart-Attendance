const editing = Boolean(initial.id);

const updateField = useCallback(
  (field, value) => {
    setForm((prev) => ({
      ...prev,
      [field]: value,
    }));
  },
  []
);

const availableOffices =
  useMemo(
    () =>
      offices.filter(
        (office) =>
          office.subsidiary ===
          form.subsidiary
      ),
    [offices, form.subsidiary]
  );