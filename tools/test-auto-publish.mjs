import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Store } from '../lib/store.mjs';
import { AutoPublisher, postText } from '../lib/auto-publish.mjs';

const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'lucian-publish-'));
const store = new Store(dir);
await store.init();
const settings = store.get('settings');
settings.brand = { ...settings.brand, name: 'GALAPA', maker: 'Carlos Ameghino', city: 'Santos Lugares' };
settings.publishing = { auto: true, postsPerCycle: 2, telegram: false, mastodon: { instance: '', token: '' } };
await store.saveSettings(settings);
await store.set('products', [{
  id: 'p1', name: 'Siri - Lámpara de techo', price: 60500, currency: 'ARS', status: 'listo',
  storefront: { url: 'https://galapa.com.ar/productos/siri-lampara-de-techo-by7n9/', available: true },
}]);

const publisher = new AutoPublisher({ store });
const result = await publisher.tick(store.settings());
assert.equal(result.created, 2);
const posts = store.get('publications');
assert.equal(posts.length, 2);
assert.ok(posts.every((post) => post.channels.includes('blog')));
assert.ok(posts.every((post) => post.text.includes('galapa.com.ar')));
assert.match(postText(posts[0]), /^\*\*/);
const second = await publisher.tick(store.settings());
assert.equal(second.created, 0, 'no publica dos veces en el mismo ciclo');
console.log('OK publicación automática: blog, deduplicación y formato de canal.');
