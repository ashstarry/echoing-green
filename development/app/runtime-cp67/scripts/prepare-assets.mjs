// CP64 owns the complete deepened-plaza asset set in public/assets.
import {access} from 'node:fs/promises';
for (const file of ['town.glb', 'runtime-registry.json', 'navigation.json', 'weather-support.json', 'stage-sites.json']) {
  await access(new URL('../public/assets/' + file, import.meta.url));
}
