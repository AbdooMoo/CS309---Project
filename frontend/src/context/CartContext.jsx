import React, { createContext, useContext, useMemo } from 'react';
import { cartApi } from '../services/api';
import { normalizeCourseListCode, useCourseListState } from './useCourseListState';

const CartContext = createContext(null);

export const normalizeCartCode = normalizeCourseListCode;

export function CartProvider({ children }) {
  const list = useCourseListState({
    api: cartApi,
    userField: 'reportCart',
    clientIdKey: 'unitrack_cart_client_id',
    label: 'cart',
  });

  const value = useMemo(
    () => ({
      cartItems: list.items,
      cartCodes: list.codes,
      cartCount: list.count,
      cartLoading: list.loading,
      cartBusyCode: list.busyCode,
      cartError: list.error,
      isInCart: list.has,
      toggleCartCourse: list.toggle,
      addToCart: list.add,
      removeFromCart: list.remove,
      replaceCart: list.replace,
      clearCart: list.clear,
      refreshCart: list.refresh,
    }),
    [
      list.items,
      list.codes,
      list.count,
      list.loading,
      list.busyCode,
      list.error,
      list.has,
      list.toggle,
      list.add,
      list.remove,
      list.replace,
      list.clear,
      list.refresh,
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
