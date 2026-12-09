import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './AuthContext';

export function normalizeCourseListCode(code) {
  return String(code || '').replace(/\s+/g, '').toUpperCase();
}

function getOrCreateClientId(storageKey) {
  try {
    const existing = localStorage.getItem(storageKey);
    if (existing) return existing;
    const generated = `cli_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    localStorage.setItem(storageKey, generated);
    return generated;
  } catch {
    return 'cli_default';
  }
}

/** Shared optimistic + MongoDB-synced course list state for Cart and Favorites contexts. */
export function useCourseListState({ api, userField, clientIdKey, label }) {
  const { user, updateUser } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyCode, setBusyCode] = useState('');
  const [error, setError] = useState('');
  const clientIdRef = useRef(getOrCreateClientId(clientIdKey));
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const userFieldRef = useRef(user?.[userField]);
  userFieldRef.current = user?.[userField];
  const updateUserRef = useRef(updateUser);
  updateUserRef.current = updateUser;

  const userId = user?._id && /^[a-f\d]{24}$/i.test(String(user._id)) ? String(user._id) : '';
  const userEmail = user?.email ? String(user.email).toLowerCase().trim() : '';

  const getOwnerPayload = useCallback(
    () => ({
      ...(userId ? { userId } : {}),
      ...(userEmail ? { email: userEmail } : {}),
      clientId: clientIdRef.current,
    }),
    [userId, userEmail]
  );

  const applyServerList = useCallback(
    (data) => {
      const nextItems = Array.isArray(data?.items) ? data.items : [];
      setItems(nextItems);
      if ((userId || userEmail) && userField) {
        const codes = nextItems.map((item) => normalizeCourseListCode(item.courseCode)).filter(Boolean);
        const prevCodes = Array.isArray(userFieldRef.current)
          ? userFieldRef.current.map(normalizeCourseListCode).filter(Boolean)
          : [];
        if (JSON.stringify(prevCodes) !== JSON.stringify(codes)) {
          updateUserRef.current({ [userField]: codes });
        }
      }
    },
    [userId, userEmail, userField]
  );

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const owner = getOwnerPayload();
      const data =
        userId || userEmail
          ? await api.merge(owner)
          : await api.get(owner);
      applyServerList(data);
    } catch (err) {
      setError(err?.message || `Unable to load ${label} from database.`);
    } finally {
      setLoading(false);
    }
  }, [api, getOwnerPayload, userId, userEmail, applyServerList, label]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const codes = useMemo(
    () => items.map((item) => normalizeCourseListCode(item.courseCode)).filter(Boolean),
    [items]
  );

  const codeSet = useMemo(() => new Set(codes), [codes]);

  const has = useCallback(
    (courseCode) => codeSet.has(normalizeCourseListCode(courseCode)),
    [codeSet]
  );

  const toggle = useCallback(
    async (courseOrCode) => {
      const rawCode =
        typeof courseOrCode === 'string'
          ? courseOrCode
          : courseOrCode?.courseCode || courseOrCode?.code || courseOrCode?.id;
      const code = normalizeCourseListCode(rawCode);
      if (!code) return false;

      const courseName =
        typeof courseOrCode === 'object'
          ? courseOrCode?.courseName || courseOrCode?.name || code
          : code;
      const department =
        typeof courseOrCode === 'object' ? courseOrCode?.department || '' : '';

      const previousItems = itemsRef.current;
      const currentlyPresent = previousItems.some(
        (item) => normalizeCourseListCode(item.courseCode) === code
      );
      const optimisticItems = currentlyPresent
        ? previousItems.filter((item) => normalizeCourseListCode(item.courseCode) !== code)
        : [
            ...previousItems,
            { courseCode: code, courseName, department, addedAt: new Date().toISOString() },
          ];

      setItems(optimisticItems);
      setBusyCode(code);
      setError('');

      try {
        const data = await api.toggle({
          ...getOwnerPayload(),
          courseCode: code,
          courseName,
          department,
        });
        applyServerList(data);
        return Boolean(data?.added);
      } catch (err) {
        setItems(previousItems);
        setError(err?.message || `Failed to update ${label} in database.`);
        return currentlyPresent;
      } finally {
        setBusyCode('');
      }
    },
    [api, getOwnerPayload, applyServerList, label]
  );

  const add = useCallback(
    async (courseOrCode) => {
      const rawCode =
        typeof courseOrCode === 'string'
          ? courseOrCode
          : courseOrCode?.courseCode || courseOrCode?.code || courseOrCode?.id;
      const code = normalizeCourseListCode(rawCode);
      if (!code) return;

      const courseName =
        typeof courseOrCode === 'object'
          ? courseOrCode?.courseName || courseOrCode?.name || code
          : code;
      const department =
        typeof courseOrCode === 'object' ? courseOrCode?.department || '' : '';

      const previousItems = itemsRef.current;
      if (previousItems.some((item) => normalizeCourseListCode(item.courseCode) === code)) {
        return;
      }

      setItems([
        ...previousItems,
        { courseCode: code, courseName, department, addedAt: new Date().toISOString() },
      ]);
      setBusyCode(code);
      setError('');

      try {
        const data = await api.addItem({
          ...getOwnerPayload(),
          courseCode: code,
          courseName,
          department,
        });
        applyServerList(data);
      } catch (err) {
        setItems(previousItems);
        setError(err?.message || `Failed to add course to ${label}.`);
      } finally {
        setBusyCode('');
      }
    },
    [api, getOwnerPayload, applyServerList, label]
  );

  const remove = useCallback(
    async (courseCode) => {
      const code = normalizeCourseListCode(courseCode);
      if (!code) return;

      const previousItems = itemsRef.current;
      setItems(previousItems.filter((item) => normalizeCourseListCode(item.courseCode) !== code));
      setBusyCode(code);
      setError('');

      try {
        const data = await api.removeItem(code, getOwnerPayload());
        applyServerList(data);
      } catch (err) {
        setItems(previousItems);
        setError(err?.message || `Failed to remove course from ${label}.`);
      } finally {
        setBusyCode('');
      }
    },
    [api, getOwnerPayload, applyServerList, label]
  );

  const replace = useCallback(
    async (coursesOrCodes) => {
      const previousItems = itemsRef.current;
      const list = Array.isArray(coursesOrCodes) ? coursesOrCodes : [];
      const optimisticItems = list
        .map((entry) => {
          const code = normalizeCourseListCode(
            typeof entry === 'string' ? entry : entry?.courseCode || entry?.code || entry?.id
          );
          if (!code) return null;
          return {
            courseCode: code,
            courseName:
              typeof entry === 'object' ? entry?.courseName || entry?.name || code : code,
            department: typeof entry === 'object' ? entry?.department || '' : '',
            addedAt: new Date().toISOString(),
          };
        })
        .filter(Boolean);

      setItems(optimisticItems);
      setBusyCode('ALL');
      setError('');

      try {
        const data = await api.replace({
          ...getOwnerPayload(),
          items: optimisticItems,
        });
        applyServerList(data);
      } catch (err) {
        setItems(previousItems);
        setError(err?.message || `Failed to update ${label}.`);
      } finally {
        setBusyCode('');
      }
    },
    [api, getOwnerPayload, applyServerList, label]
  );

  const clear = useCallback(async () => {
    const previousItems = itemsRef.current;
    setItems([]);
    setBusyCode('ALL');
    setError('');

    try {
      const data = await api.clear(getOwnerPayload());
      applyServerList(data);
    } catch (err) {
      setItems(previousItems);
      setError(err?.message || `Failed to clear ${label}.`);
    } finally {
      setBusyCode('');
    }
  }, [api, getOwnerPayload, applyServerList, label]);

  return {
    items,
    codes,
    count: codes.length,
    loading,
    busyCode,
    error,
    has,
    toggle,
    add,
    remove,
    replace,
    clear,
    refresh,
  };
}
