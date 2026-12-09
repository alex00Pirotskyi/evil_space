import test from 'node:test';
import assert from 'node:assert/strict';
import { stagingAssetCachePolicy as cache } from './staging_v7.js';
test('staging caches only content-addressed application and engine files immutably',()=>{
  for(const path of ['/v12-static/app/0123456789abcdef0123/main.dart.js','/v12-static/engine/0123456789abcdef0123/chromium/canvaskit.wasm'])
    assert.match(cache(path,'GET',200),/immutable/);
  for(const path of ['/','/book','/menu','/admin','/api/public/account/wifi','/api/public/menu','/api/public/status'])
    assert.match(cache(path,'GET',200),/no-store/);
  for(const path of ['/main.dart.js','/assets/assets/fonts/Inter.ttf','/canvaskit/canvaskit.wasm'])
    assert.match(cache(path,'GET',200),/must-revalidate/);
  assert.match(cache('/v12-static/app/0123456789abcdef0123/main.dart.js','GET',404),/no-store/);
  assert.match(cache('/v12-static/app/0123456789abcdef0123/main.dart.js','POST',200),/no-store/);
});
