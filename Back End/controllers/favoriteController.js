import Favorite from '../models/Favorite.js';
import { createCourseListHandlers, normalizeCourseCode } from './courseListControllerFactory.js';

export { normalizeCourseCode };

const handlers = createCourseListHandlers({
  Model: Favorite,
  userField: 'favoriteCourses',
  label: 'favorites',
});

export const getFavorites = handlers.get;
export const toggleFavoriteItem = handlers.toggleItem;
export const addFavoriteItem = handlers.addItem;
export const removeFavoriteItem = handlers.removeItem;
export const replaceFavorites = handlers.replace;
export const clearFavorites = handlers.clear;
export const mergeFavorites = handlers.merge;
