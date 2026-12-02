import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isPreviewHost, legacyCachesToDelete } from "./register-sw";

test("offline worker stays off in editor previews", () => {
  assert.equal(isPreviewHost("id-preview--c4779272-19cc-4e87-959f-a75116596f33.lovable.app"), true);
  assert.equal(isPreviewHost("preview-abc123--custom-zone-maker.lovable.app"), true);
  assert.equal(isPreviewHost("x.lovableproject.com"), true);
});

test("offline worker is allowed on the published site and custom domain", () => {
  assert.equal(isPreviewHost("pos.sahlapay.dz"), false);
  assert.equal(isPreviewHost("custom-zone-maker.lovable.app"), false);
});

test("old offline files are kept until the new offline worker has taken over", () => {
  const old = ["sahlapos-v12-shell", "sahlapos-v12-assets"];
  assert.deepEqual(legacyCachesToDelete(old, true), []);
  assert.deepEqual(legacyCachesToDelete([...old, "workbox-precache-v2-https://pos.sahlapay.dz/"], false), []);
  assert.deepEqual(legacyCachesToDelete([...old, "workbox-precache-v2-https://pos.sahlapay.dz/", "sahlapos-hashed-assets"], true), old);
});
