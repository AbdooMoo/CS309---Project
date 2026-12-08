import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import { cartApi } from '../services/api';

const CLIENT_ID_KEY = 'unitrack_cart_client_id';
const CartContext = createContext(null);

export function normalizeCartCode(code) {
  return String(code || '').replace(/\s+/g, '').toUpperCase();
}

function getOrCreateClientId() {
  try {
    const existing = localStorage.getItem(CLIENT_ID_KEY);
    if (existing) return existing;
    const generated = `cli_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    localStorage.setItem(CLIENT_ID_KEY, generated);
    return generated;
  } catch {
    return 'cli_default';
  }
}

export function CartProvider({ children }) {
  const { user, updateUser } = useAuth();
  const [cartItems, setCartItems] = useState([]);
  const [cartLoading, setCartLoading] = useState(true);
  const [cartBusyCode, setCartBusyCode] = useState('');
  const [cartError, setCartError] = useState('');
  const clientIdRef = useRef(getOrCreateClientId());
  const cartItemsRef = useRef(cartItems);
  cartItemsRef.current = cartItems;
  const userReportCartRef = useRef(user?.reportCart);
  userReportCartRef.current = user?.reportCart;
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

  const applyServerCart = useCallback(
    (data) => {
      const items = Array.isArray(data?.items) ? data.items : [];
      setCartItems(items);
      if (userId || userEmail) {
        const codes = items.map((item) => normalizeCartCode(item.courseCode)).filter(Boolean);
        const prevCodes = Array.isArray(userReportCartRef.current)
          ? userReportCartRef.current.map(normalizeCartCode).filter(Boolean)
          : [];
        if (JSON.stringify(prevCodes) !== JSON.stringify(codes)) {
          updateUserRef.current({ reportCart: codes });
        }
      }
    },
    [userId, userEmail]
  );

  const refreshCart = useCallback(async () => {
    setCartLoading(true);
    setCartError('');
    try {
      const owner = getOwnerPayload();
      const data =
        userId || userEmail
          ? await cartApi.merge(owner)
          : await cartApi.get(owner);
      applyServerCart(data);
    } catch (error) {
      setCartError(error?.message || 'Unable to load cart from database.');
    } finally {
      setCartLoading(false);
    }
  }, [getOwnerPayload, userId, userEmail, applyServerCart]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const cartCodes = useMemo(
    () => cartItems.map((item) => normalizeCartCode(item.courseCode)).filter(Boolean),
    [cartItems]
  );

  const cartCodeSet = useMemo(() => new Set(cartCodes), [cartCodes]);

  const isInCart = useCallback(
    (courseCode) => cartCodeSet.has(normalizeCartCode(courseCode)),
    [cartCodeSet]
  );

  const toggleCartCourse = useCallback(
    async (courseOrCode) => {
      const rawCode =
        typeof courseOrCode === 'string'
          ? courseOrCode
          : courseOrCode?.courseCode || courseOrCode?.code || courseOrCode?.id;
      const code = normalizeCartCode(rawCode);
      if (!code) return false;

      const courseName =
        typeof courseOrCode === 'object'
          ? courseOrCode?.courseName || courseOrCode?.name || code
          : code;
      const department =
        typeof courseOrCode === 'object' ? courseOrCode?.department || '' : '';

      const previousItems = cartItemsRef.current;
      const currentlyInCart = previousItems.some(
        (item) => normalizeCartCode(item.courseCode) === code
      );
      const optimisticItems = currentlyInCart
        ? previousItems.filter((item) => normalizeCartCode(item.courseCode) !== code)
        : [
            ...previousItems,
            { courseCode: code, courseName, department, addedAt: new Date().toISOString() },
          ];

      setCartItems(optimisticItems);
      setCartBusyCode(code);
      setCartError('');

      try {
        const data = await cartApi.toggle({
          ...getOwnerPayload(),
          courseCode: code,
          courseName,
          department,
        });
        applyServerCart(data);
        return Boolean(data?.added);
      } catch (error) {
        setCartItems(previousItems);
        setCartError(error?.message || 'Failed to update cart in database.');
        return currentlyInCart;
      } finally {
        setCartBusyCode('');
      }
    },
    [getOwnerPayload, applyServerCart]
  );

  const addToCart = useCallback(
    async (courseOrCode) => {
      const rawCode =
        typeof courseOrCode === 'string'
          ? courseOrCode
          : courseOrCode?.courseCode || courseOrCode?.code || courseOrCode?.id;
      const code = normalizeCartCode(rawCode);
      if (!code) return;

      const courseName =
        typeof courseOrCode === 'object'
          ? courseOrCode?.courseName || courseOrCode?.name || code
          : code;
      const department =
        typeof courseOrCode === 'object' ? courseOrCode?.department || '' : '';

      const previousItems = cartItemsRef.current;
      if (previousItems.some((item) => normalizeCartCode(item.courseCode) === code)) {
        return;
      }

      setCartItems([
        ...previousItems,
        { courseCode: code, courseName, department, addedAt: new Date().toISOString() },
      ]);
      setCartBusyCode(code);
      setCartError('');

      try {
        const data = await cartApi.addItem({
          ...getOwnerPayload(),
          courseCode: code,
          courseName,
          department,
        });
        applyServerCart(data);
      } catch (error) {
        setCartItems(previousItems);
        setCartError(error?.message || 'Failed to add course to cart.');
      } finally {
        setCartBusyCode('');
      }
    },
    [getOwnerPayload, applyServerCart]
  );

  const removeFromCart = useCallback(
    async (courseCode) => {
      const code = normalizeCartCode(courseCode);
      if (!code) return;

      const previousItems = cartItemsRef.current;
      setCartItems(previousItems.filter((item) => normalizeCartCode(item.courseCode) !== code));
      setCartBusyCode(code);
      setCartError('');

      try {
        const data = await cartApi.removeItem(code, getOwnerPayload());
        applyServerCart(data);
      } catch (error) {
        setCartItems(previousItems);
        setCartError(error?.message || 'Failed to remove course from cart.');
      } finally {
        setCartBusyCode('');
      }
    },
    [getOwnerPayload, applyServerCart]
  );

  const replaceCart = useCallback(
    async (coursesOrCodes) => {
      const previousItems = cartItemsRef.current;
      const list = Array.isArray(coursesOrCodes) ? coursesOrCodes : [];
      const optimisticItems = list
        .map((entry) => {
          const code = normalizeCartCode(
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

      setCartItems(optimisticItems);
      setCartBusyCode('ALL');
      setCartError('');

      try {
        const data = await cartApi.replace({
          ...getOwnerPayload(),
          items: optimisticItems,
        });
        applyServerCart(data);
      } catch (error) {
        setCartItems(previousItems);
        setCartError(error?.message || 'Failed to update cart.');
      } finally {
        setCartBusyCode('');
      }
    },
    [getOwnerPayload, applyServerCart]
  );

  const clearCart = useCallback(async () => {
    const previousItems = cartItemsRef.current;
    setCartItems([]);
    setCartBusyCode('ALL');
    setCartError('');

    try {
      const data = await cartApi.clear(getOwnerPayload());
      applyServerCart(data);
    } catch (error) {
      setCartItems(previousItems);
      setCartError(error?.message || 'Failed to clear cart.');
    } finally {
      setCartBusyCode('');
    }
  }, [getOwnerPayload, applyServerCart]);

  const value = useMemo(
    () => ({
      cartItems,
      cartCodes,
      cartCount: cartCodes.length,
      cartLoading,
      cartBusyCode,
      cartError,
      isInCart,
      toggleCartCourse,
      addToCart,
      removeFromCart,
      replaceCart,
      clearCart,
      refreshCart,
    }),
    [
      cartItems,
      cartCodes,
      cartLoading,
      cartBusyCode,
      cartError,
      isInCart,
      toggleCartCourse,
      addToCart,
      removeFromCart,
      replaceCart,
      clearCart,
      refreshCart,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
