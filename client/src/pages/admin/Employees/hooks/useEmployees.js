import { useCallback, useEffect, useState } from 'react';
import { api } from '../../../../api.js';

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
        await api.users(typeof query === 'object' ? query : { q: query, page });

      setError('');
      setData(result);
    } catch (err) {
      setError(err.message);
      setData({ items: [], total: 0, page, limit: 50 });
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