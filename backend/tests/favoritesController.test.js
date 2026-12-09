import { describe, it, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

import Favorite from '../models/Favorite.js';
import Cart from '../models/Cart.js';
import User from '../models/User.js';
import Course from '../models/Course.js';
import {
  getFavorites,
  toggleFavoriteItem,
  clearFavorites,
  mergeFavorites,
} from '../controllers/favoriteController.js';
import { getCart, toggleCartItem } from '../controllers/cartController.js';

function createMockRes() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

afterEach(() => {
  mock.restoreAll();
});

describe('Favorites & Cart Controllers', () => {
  it('rejects requests missing user or client identifier', async () => {
    const res = createMockRes();
    await getFavorites({ query: {} }, res);
    assert.equal(res.statusCode, 400);
    assert.match(res.body.message, /favorites client identifier/i);
  });

  it('seeds Favorite doc from User.favoriteCourses on first load', async () => {
    const userId = new mongoose.Types.ObjectId();
    mock.method(User, 'findById', async () => ({
      _id: userId,
      email: 'student@science.cu.edu.eg',
      favoriteCourses: ['CS301'],
    }));
    mock.method(Favorite, 'findOne', async () => null);
    mock.method(Course, 'find', async () => [
      { code: 'CS301', name: 'Web Basics', department: 'Computer Science' },
    ]);
    mock.method(Favorite, 'create', async (doc) => ({
      _id: new mongoose.Types.ObjectId(),
      ...doc,
      updatedAt: new Date(),
    }));

    const res = createMockRes();
    await getFavorites({ query: { userId: String(userId) } }, res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.courseCodes, ['CS301']);
    assert.equal(res.body.items[0].courseName, 'Web Basics');
  });

  it('toggles favorite item and syncs User.favoriteCourses', async () => {
    const userId = new mongoose.Types.ObjectId();
    const userDoc = {
      _id: userId,
      email: 'student@science.cu.edu.eg',
      favoriteCourses: [],
      save: mock.fn(async () => {}),
    };
    const favDoc = {
      _id: new mongoose.Types.ObjectId(),
      ownerKey: `user:${userId}`,
      userId,
      userEmail: userDoc.email,
      items: [],
      save: mock.fn(async () => {}),
    };

    mock.method(User, 'findById', async () => userDoc);
    mock.method(Favorite, 'findOne', async () => favDoc);
    mock.method(Course, 'findOne', async () => ({
      code: 'CS305',
      name: 'Database Systems',
      department: 'Computer Science',
    }));

    const addRes = createMockRes();
    await toggleFavoriteItem(
      { query: {}, body: { userId: String(userId), courseCode: 'cs 305' } },
      addRes
    );
    assert.equal(addRes.statusCode, 200);
    assert.equal(addRes.body.added, true);
    assert.deepEqual(addRes.body.courseCodes, ['CS305']);
    assert.deepEqual(userDoc.favoriteCourses, ['CS305']);

    const removeRes = createMockRes();
    await toggleFavoriteItem(
      { query: {}, body: { userId: String(userId), courseCode: 'CS305' } },
      removeRes
    );
    assert.equal(removeRes.statusCode, 200);
    assert.equal(removeRes.body.added, false);
    assert.deepEqual(removeRes.body.courseCodes, []);
    assert.deepEqual(userDoc.favoriteCourses, []);
  });

  it('clears favorites and merges guest favorites into authenticated user', async () => {
    const userId = new mongoose.Types.ObjectId();
    const userDoc = {
      _id: userId,
      email: 'student@science.cu.edu.eg',
      favoriteCourses: ['CS301'],
      save: mock.fn(async () => {}),
    };
    const userFavDoc = {
      _id: new mongoose.Types.ObjectId(),
      ownerKey: `user:${userId}`,
      userId,
      userEmail: userDoc.email,
      items: [{ courseCode: 'CS301', courseName: 'Web Basics', department: 'CS' }],
      save: mock.fn(async () => {}),
    };
    const guestFavDoc = {
      _id: new mongoose.Types.ObjectId(),
      ownerKey: 'guest:cli_abc',
      items: [{ courseCode: 'CS309', courseName: 'Web Development', department: 'CS' }],
      save: mock.fn(async () => {}),
    };

    mock.method(User, 'findById', async () => userDoc);
    mock.method(Favorite, 'findOne', async ({ ownerKey }) =>
      ownerKey === 'guest:cli_abc' ? guestFavDoc : userFavDoc
    );

    const mergeRes = createMockRes();
    await mergeFavorites(
      { body: { userId: String(userId), clientId: 'cli_abc' } },
      mergeRes
    );
    assert.equal(mergeRes.statusCode, 200);
    assert.deepEqual(mergeRes.body.courseCodes, ['CS301', 'CS309']);
    assert.deepEqual(userDoc.favoriteCourses, ['CS301', 'CS309']);
    assert.equal(guestFavDoc.items.length, 0);

    const clearRes = createMockRes();
    await clearFavorites({ query: { userId: String(userId) }, body: {} }, clearRes);
    assert.equal(clearRes.statusCode, 200);
    assert.deepEqual(clearRes.body.courseCodes, []);
    assert.deepEqual(userDoc.favoriteCourses, []);
  });

  it('keeps Cart controller working with reportCart field', async () => {
    const userId = new mongoose.Types.ObjectId();
    const userDoc = {
      _id: userId,
      email: 'inst@science.cu.edu.eg',
      reportCart: [],
      save: mock.fn(async () => {}),
    };
    const cartDoc = {
      _id: new mongoose.Types.ObjectId(),
      ownerKey: `user:${userId}`,
      userId,
      userEmail: userDoc.email,
      items: [],
      save: mock.fn(async () => {}),
    };

    mock.method(User, 'findById', async () => userDoc);
    mock.method(Cart, 'findOne', async () => cartDoc);
    mock.method(Course, 'findOne', async () => ({
      code: 'CS301',
      name: 'Web Basics',
      department: 'Computer Science',
    }));

    const res = createMockRes();
    await toggleCartItem({ query: {}, body: { userId: String(userId), courseCode: 'CS301' } }, res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.courseCodes, ['CS301']);
    assert.deepEqual(userDoc.reportCart, ['CS301']);

    const getRes = createMockRes();
    await getCart({ query: { userId: String(userId) } }, getRes);
    assert.equal(getRes.statusCode, 200);
    assert.deepEqual(getRes.body.courseCodes, ['CS301']);
  });
});
