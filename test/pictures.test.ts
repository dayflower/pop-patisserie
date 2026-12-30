import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PICTURE_ROWS } from '../src/picture-data.ts';
import { dotsFor, emptyAlbum, paint, pictureOf, refill, sizeOf } from '../src/pictures.ts';

/** Always the first of the choices. */
const first = () => 0;

test('every picture is well-formed, with its own id and names', () => {
  for (const [id, ja, en, colors, dots] of PICTURE_ROWS) {
    assert.match(colors, /^(#[0-9a-f]{6})+$/, id);
    assert.equal(dots.length, 400, id);
    assert.ok([...dots].every((c) => c === '.' || Number(c) < colors.length / 7), id);
    assert.ok(ja && en, id);
  }
  for (const column of [0, 1, 2]) assert.equal(new Set(PICTURE_ROWS.map((r) => r[column])).size, PICTURE_ROWS.length);
});

test('dots appear in a scattered but fixed order, each once', () => {
  const [id] = PICTURE_ROWS[0];
  const { dots } = pictureOf(id);
  const places = dots.map((d) => d.y * 20 + d.x);
  assert.equal(new Set(places).size, sizeOf(id));
  assert.notDeepEqual(places, [...places].sort((a, b) => a - b));
});

test('all dots of a game go into one picture, and better games give more', () => {
  const album = emptyAlbum();
  album.done.push(PICTURE_ROWS[0][0], PICTURE_ROWS[1][0]);
  const { index, finished } = paint(album, dotsFor(0), () => 0.5);
  assert.equal(finished, false);
  assert.deepEqual(album.open.map((o) => o.filled), [0, 1, 2].map((i) => (i === index ? dotsFor(0) : 0)));
  assert.ok(dotsFor(0) < dotsFor(1) && dotsFor(1) < dotsFor(2));
});

test('one picture is open at first, then two, then three', () => {
  const album = emptyAlbum();
  refill(album);
  const counts = [album.open.length];
  while (album.done.length < 4) {
    const result = paint(album, 20);
    if (result.finished) {
      counts.push(album.open.length);
      assert.equal(result.grew, album.done.length <= 2);
    }
  }
  assert.deepEqual(counts, [1, 2, 3, 3, 3]);
});

test('dots left over after the last one are lost', () => {
  const album = emptyAlbum();
  refill(album, first);
  const { id } = album.open[0];
  album.open[0].filled = sizeOf(id) - 1;
  const result = paint(album, 24, first);
  assert.equal(result.filled, sizeOf(id));
  assert.ok(result.finished);
  assert.deepEqual(album.done, [id]);
  assert.ok(album.open.every((o) => o.filled === 0 && o.id !== id));
});

test('pictures repeat only after all of them are finished', () => {
  const album = emptyAlbum();
  while (album.done.length < PICTURE_ROWS.length) {
    paint(album, 400);
    const fresh = album.open.filter((o) => !album.done.includes(o.id)).length;
    assert.equal(fresh, Math.min(album.open.length, PICTURE_ROWS.length - album.done.length));
  }
  assert.equal(new Set(album.done).size, PICTURE_ROWS.length);
  paint(album, 400);
  assert.equal(album.open.length, 3);
  assert.equal(album.done.length, PICTURE_ROWS.length);
});

test('a picture that no longer exists is replaced', () => {
  const album = { open: [{ id: 'gone', filled: 5 }], done: [] };
  refill(album);
  assert.equal(album.open.length, 1);
  assert.notEqual(album.open[0].id, 'gone');
});
