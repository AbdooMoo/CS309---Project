import express from 'express';
import {
  getFavorites,
  toggleFavoriteItem,
  addFavoriteItem,
  removeFavoriteItem,
  replaceFavorites,
  clearFavorites,
  mergeFavorites,
} from '../controllers/favoriteController.js';

const router = express.Router();

router.get('/', getFavorites);
router.put('/', replaceFavorites);
router.delete('/', clearFavorites);
router.post('/toggle', toggleFavoriteItem);
router.post('/items', addFavoriteItem);
router.delete('/items/:courseCode', removeFavoriteItem);
router.post('/merge', mergeFavorites);

export default router;
