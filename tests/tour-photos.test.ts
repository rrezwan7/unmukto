import { test } from "node:test";
import assert from "node:assert/strict";
import { delivery, readPhotos, photoLink, maxPhotos, maxPhotoBytes } from "../src/lib/tour-photos";

test("old links keep their order, deduplicate the cover and filter invalid URLs", () => {
  const cover = "https://example.org/view.jpg";
  assert.deepEqual(
    readPhotos(cover, "/images/a.png\n" + cover + "\nhttp://insecure.test/a").map((p) => p.url),
    [cover, "/images/a.png"],
  );
  assert.deepEqual(readPhotos(null, null), []);
});
test("captions and asset references follow a changed cover", () => {
  const photos = [
    { url: "/images/one.png", alt: "One", asset: "abc" },
    { url: "/images/two.png", alt: "দুই", asset: "def" },
  ];
  assert.deepEqual(readPhotos(photos[1].url, JSON.stringify(photos)), [photos[1], photos[0]]);
  assert.equal(readPhotos(photos[0].url, "[broken").length, 1);
});
test("photo links reject credentials, insecure origins and escaped local paths", () => {
  for (const value of [
    "http://test.net/a",
    "//host",
    "/images/../login",
    "/images/%2e%2e/admin",
    "https://user:pass@example.org/file",
    "data:image/png;base64,AA",
    "/api/auth",
    "/images/space name",
  ])
    assert.equal(photoLink(value), null);
  assert.equal(photoLink("/images/one.png"), "/images/one.png");
  assert.ok(maxPhotos * maxPhotoBytes < 4000000);
});
test("responsive transformations only affect managed delivery URLs", () => {
  const prefix = "https://res.cloudinary.com/example/image/upload/";
  const path = "v123/unmukto/tours/1-example.webp";
  assert.equal(delivery(prefix + path, 720), prefix + "f_auto,q_auto,c_limit,w_720/" + path);
  for (const url of [
    prefix + "v123/other/image.jpg",
    "/images/logo.png",
    "https://external.example/image.jpg",
  ])
    assert.equal(delivery(url, 480), url);
});
