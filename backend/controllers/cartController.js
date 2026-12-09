import Cart from '../models/Cart.js';
import { createCourseListHandlers, normalizeCourseCode } from './courseListControllerFactory.js';

export { normalizeCourseCode };

const handlers = createCourseListHandlers({
  Model: Cart,
  userField: 'reportCart',
  label: 'cart',
});

export const getCart = handlers.get;
export const toggleCartItem = handlers.toggleItem;
export const addCartItem = handlers.addItem;
export const removeCartItem = handlers.removeItem;
export const replaceCart = handlers.replace;
export const clearCart = handlers.clear;
export const mergeCart = handlers.merge;
