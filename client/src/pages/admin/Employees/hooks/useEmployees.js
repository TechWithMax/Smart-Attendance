import { useCallback, useEffect, useState } from 'react';
import { api } from '../../../api.js';

export default function useEmployees(
  query,
  page
) {
  const [data, setData] = useState({
    items: [],
    total: 0,
    limit: 50,
  });

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState('');

  const load = useCallback(async () => {
    try {
      setLoading(true);

      const result =
        await api.users({
          q: query,
          page,
        });

      setData(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [query, page]);

  useEffect(() => {
    load();
  }, [load]);

  return {
    data,
    loading,
    error,
    setError,
    reload: load,
  };
}