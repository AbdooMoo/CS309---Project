import React, { createContext, useContext, useMemo } from 'react';
import { favoritesApi } from '../services/api';
import { normalizeCourseListCode, useCourseListState } from './useCourseListState';

const FavoritesContext = createContext(null);

export const normalizeFavoriteCode = normalizeCourseListCode;

export function FavoritesProvider({ children }) {
  const list = useCourseListState({
    api: favoritesApi,
    userField: 'favoriteCourses',
    clientIdKey: 'unitrack_favorites_client_id',
    label: 'favorites',
  });

  const value = useMemo(
    () => ({
      favoriteItems: list.items,
      favoriteCodes: list.codes,
      favoriteCount: list.count,
      favoritesLoading: list.loading,
      favoriteBusyCode: list.busyCode,
      favoriteError: list.error,
      isFavorite: list.has,
      toggleFavoriteCourse: list.toggle,
      addFavoriteCourse: list.add,
      removeFavoriteCourse: list.remove,
      replaceFavorites: list.replace,
      clearFavorites: list.clear,
      refreshFavorites: list.refresh,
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

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites() {
  const context = useContext(FavoritesContext);
  if (!context) {
    throw new Error('useFavorites must be used within a FavoritesProvider');
  }
  return context;
}
