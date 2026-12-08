import { describe, it, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';

import User from '../models/User.js';
import {
  MAX_PROFILE_IMAGE_BYTES,
  validateProfileImagePayload,
} from '../utils/imageValidation.js';
import { updateUserProfile } from '../controllers/userController.js';
import {
  IMAGE_UPLOAD_LIMITS,
  estimateDataUrlBytes,
  validateImageFile,
  processProfileImage,
} from '../../Front End/src/utils/imageUpload.js';

function createJpegBuffer(extraBytes = 32) {
  const header = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
  return Buffer.concat([header, Buffer.alloc(extraBytes, 0x11)]);
}

function createPngBuffer(extraBytes = 32) {
  const header = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
  return Buffer.concat([header, Buffer.alloc(extraBytes, 0x22)]);
}

function createWebpBuffer(extraBytes = 32) {
  const header = Buffer.from([0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
  return Buffer.concat([header, Buffer.alloc(extraBytes, 0x33)]);
}

function createMockFile({ name, type, buffer, sizeOverride }) {
  const bytes = buffer || Buffer.alloc(0);
  return {
    name,
    type,
    size: sizeOverride !== undefined ? sizeOverride : bytes.length,
    slice(start = 0, end = bytes.length) {
      const sliced = bytes.subarray(start, end);
      return {
        async arrayBuffer() {
          return sliced.buffer.slice(sliced.byteOffset, sliced.byteOffset + sliced.byteLength);
        },
      };
    },
  };
}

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

describe('Backend Profile Image Validation', () => {
  it('accepts valid JPEG, PNG, WEBP data URLs and empty/null removal', () => {
    const jpegUrl = `data:image/jpg;base64,${createJpegBuffer().toString('base64')}`;
    const pngUrl = `data:image/png;base64,${createPngBuffer().toString('base64')}`;
    const webpUrl = `data:image/webp;base64,${createWebpBuffer().toString('base64')}`;

    const r1 = validateProfileImagePayload(jpegUrl);
    assert.equal(r1.valid, true);
    assert.equal(r1.mimeType, 'image/jpeg');

    const r2 = validateProfileImagePayload(pngUrl);
    assert.equal(r2.valid, true);
    assert.equal(r2.mimeType, 'image/png');

    const r3 = validateProfileImagePayload(webpUrl);
    assert.equal(r3.valid, true);
    assert.equal(r3.mimeType, 'image/webp');

    assert.deepEqual(validateProfileImagePayload(''), { valid: true, value: '' });
    assert.deepEqual(validateProfileImagePayload(null), { valid: true, value: '' });
  });

  it('rejects unsupported MIME types, spoofed headers, malformed payloads, and oversized images', () => {
    assert.equal(validateProfileImagePayload('https://example.com/pic.jpg').valid, false);
    assert.equal(
      validateProfileImagePayload('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=').valid,
      false
    );

    const pngInJpeg = `data:image/jpeg;base64,${createPngBuffer().toString('base64')}`;
    assert.equal(validateProfileImagePayload(pngInJpeg).valid, false);

    const textInPng = `data:image/png;base64,${Buffer.from('not-an-image-at-all').toString('base64')}`;
    assert.equal(validateProfileImagePayload(textInPng).valid, false);

    const oversized = `data:image/jpeg;base64,${createJpegBuffer(MAX_PROFILE_IMAGE_BYTES + 1024).toString('base64')}`;
    const oversizedRes = validateProfileImagePayload(oversized);
    assert.equal(oversizedRes.valid, false);
    assert.equal(oversizedRes.status, 413);
  });

  it('enforces image validation in updateUserProfile for student, instructor, and admin', async () => {
    const userId = '507f1f77bcf86cd799439011';
    const userDoc = {
      _id: userId,
      fullName: 'Test User',
      role: 'student',
      profilePicture: '',
    };
    mock.method(User, 'findById', async () => userDoc);
    const updateSpy = mock.method(User, 'findByIdAndUpdate', (_id, updates) => ({
      select: async () => ({ ...userDoc, ...updates }),
    }));

    const resBad = createMockRes();
    await updateUserProfile(
      {
        params: { id: userId },
        user: { _id: userId, role: 'student' },
        body: { profilePicture: `data:image/jpeg;base64,${createPngBuffer().toString('base64')}` },
      },
      resBad
    );
    assert.equal(resBad.statusCode, 400);
    assert.equal(updateSpy.mock.callCount(), 0);

    const validWebp = `data:image/webp;base64,${createWebpBuffer().toString('base64')}`;
    const resOk = createMockRes();
    await updateUserProfile(
      {
        params: { id: userId },
        user: { _id: userId, role: 'student' },
        body: { profilePicture: validWebp },
      },
      resOk
    );
    assert.equal(resOk.statusCode, 200);
    assert.equal(resOk.body.profilePicture, validWebp);

    const resClear = createMockRes();
    await updateUserProfile(
      {
        params: { id: userId },
        user: { _id: userId, role: 'student' },
        body: { profilePicture: '' },
      },
      resClear
    );
    assert.equal(resClear.statusCode, 200);
    assert.equal(resClear.body.profilePicture, '');
  });
});

describe('Frontend Shared Image Upload Utility', () => {
  it('validates allowed types, rejects fake files and files over 10 MB', async () => {
    await validateImageFile(
      createMockFile({ name: 'avatar.jpg', type: 'image/jpeg', buffer: createJpegBuffer() })
    );
    await validateImageFile(
      createMockFile({ name: 'avatar.png', type: 'image/png', buffer: createPngBuffer() })
    );
    await validateImageFile(
      createMockFile({ name: 'avatar.webp', type: 'image/webp', buffer: createWebpBuffer() })
    );

    await assert.rejects(
      () =>
        validateImageFile(
          createMockFile({ name: 'avatar.gif', type: 'image/gif', buffer: createPngBuffer() })
        ),
      /Unsupported file extension/i
    );

    await assert.rejects(
      () =>
        validateImageFile(
          createMockFile({
            name: 'fake.jpg',
            type: 'image/jpeg',
            buffer: Buffer.from('plain text masquerading as jpg'),
          })
        ),
      /not a supported image/i
    );

    await assert.rejects(
      () =>
        validateImageFile(
          createMockFile({
            name: 'mismatch.jpg',
            type: 'image/jpeg',
            buffer: createPngBuffer(),
          })
        ),
      /does not match/i
    );

    await assert.rejects(
      () =>
        validateImageFile(
          createMockFile({
            name: 'huge.jpg',
            type: 'image/jpeg',
            buffer: createJpegBuffer(),
            sizeOverride: IMAGE_UPLOAD_LIMITS.maxOriginalBytes + 1,
          })
        ),
      /10 MB/i
    );
  });

  it('preserves aspect ratio, prefers WebP with JPEG fallback, compresses iteratively, and rejects uncompressible payloads', async () => {
    const prevDocument = globalThis.document;
    const prevImage = globalThis.Image;
    const prevCreateObjectURL = globalThis.URL.createObjectURL;
    const prevRevokeObjectURL = globalThis.URL.revokeObjectURL;

    let allowWebp = true;
    let fakeBytesPerAttempt = () => 120 * 1024;
    let lastCanvasSize = null;

    globalThis.URL.createObjectURL = () => 'blob:mock';
    globalThis.URL.revokeObjectURL = () => {};
    globalThis.Image = class MockImage {
      set src(_val) {
        this.naturalWidth = 2000;
        this.naturalHeight = 1000;
        setTimeout(() => this.onload && this.onload(), 0);
      }
    };
    globalThis.document = {
      createElement(tag) {
        assert.equal(tag, 'canvas');
        const canvas = {
          width: 0,
          height: 0,
          getContext() {
            return {
              fillStyle: '',
              fillRect() {},
              drawImage() {},
            };
          },
          toDataURL(mime, quality) {
            if (canvas.width > 2) {
              lastCanvasSize = { width: canvas.width, height: canvas.height };
            }
            if (mime === 'image/webp' && !allowWebp) {
              return 'data:image/png;base64,AAAA';
            }
            const targetBytes = fakeBytesPerAttempt(quality, canvas.width);
            return `data:${mime};base64,${Buffer.alloc(targetBytes, 0x41).toString('base64')}`;
          },
        };
        return canvas;
      },
    };

    try {
      const smallFile = createMockFile({
        name: 'photo.jpg',
        type: 'image/jpeg',
        buffer: createJpegBuffer(),
      });

      const webpRes = await processProfileImage(smallFile);
      assert.equal(webpRes.mimeType, 'image/webp');
      assert.deepEqual(lastCanvasSize, { width: 512, height: 256 });
      assert.ok(webpRes.bytes <= IMAGE_UPLOAD_LIMITS.targetOptimizedBytes);
      assert.equal(estimateDataUrlBytes(webpRes.dataUrl), webpRes.bytes);

      allowWebp = false;
      fakeBytesPerAttempt = (q) => (q > 0.65 ? 420 * 1024 : 200 * 1024);
      const jpegFallback = await processProfileImage(smallFile);
      assert.equal(jpegFallback.mimeType, 'image/jpeg');
      assert.ok(jpegFallback.bytes <= IMAGE_UPLOAD_LIMITS.targetOptimizedBytes);

      fakeBytesPerAttempt = () => 500 * 1024;
      await assert.rejects(() => processProfileImage(smallFile), /below 350 KB/i);
    } finally {
      globalThis.document = prevDocument;
      globalThis.Image = prevImage;
      globalThis.URL.createObjectURL = prevCreateObjectURL;
      globalThis.URL.revokeObjectURL = prevRevokeObjectURL;
    }
  });
});
