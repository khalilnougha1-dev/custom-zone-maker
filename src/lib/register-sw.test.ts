import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isPreviewHost, legacyCachesToDelete, isGeneratedWorker, offlineReadiness, shouldDropStuckWorker } from "./register-sw";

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

test("the app is reported ready for offline use only when everything it needs is on the device", () => {
  assert.equal(offlineReadiness({ workerActive: true, hasPrecache: true, hasStartPage: true }), "ready");
  assert.equal(offlineReadiness({ workerActive: false, hasPrecache: true, hasStartPage: true }), "preparing");
  assert.equal(offlineReadiness({ workerActive: true, hasPrecache: false, hasStartPage: true }), "preparing");
  assert.equal(offlineReadiness({ workerActive: true, hasPrecache: true, hasStartPage: false }), "preparing");
});

test("a stuck old offline worker is removed only when it has nothing left to open and the new one failed", () => {
  assert.equal(shouldDropStuckWorker({ newWorkerActive: false, online: true, startPageStored: false }), true);
  assert.equal(shouldDropStuckWorker({ newWorkerActive: false, online: true, startPageStored: true }), false);
  assert.equal(shouldDropStuckWorker({ newWorkerActive: true, online: true, startPageStored: false }), false);
  assert.equal(shouldDropStuckWorker({ newWorkerActive: false, online: false, startPageStored: false }), false);
});

test("the previous hand-written worker is never mistaken for the new one", () => {
  assert.equal(isGeneratedWorker("https://pos.sahlapay.dz/sw.js"), false);
  assert.equal(isGeneratedWorker(undefined), false);
  assert.equal(isGeneratedWorker("https://pos.sahlapay.dz/sw.js?g=1"), true);
});
