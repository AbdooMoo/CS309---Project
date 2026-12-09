import express from 'express';
import {
  getCart,
  toggleCartItem,
  addCartItem,
  removeCartItem,
  replaceCart,
  clearCart,
  mergeCart,
} from '../controllers/cartController.js';

const router = express.Router();

router.get('/', getCart);
router.put('/', replaceCart);
router.delete('/', clearCart);
router.post('/toggle', toggleCartItem);
router.post('/items', addCartItem);
router.delete('/items/:courseCode', removeCartItem);
router.post('/merge', mergeCart);

export default router;
