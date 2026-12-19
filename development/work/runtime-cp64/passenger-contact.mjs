import {writeFile} from 'node:fs/promises';
import {rows} from '../../app/runtime-cp64/tests/support/passenger-contact.mjs';
await writeFile(new URL('../../../outputs/koyoi-2.0-kernel/k5/contact-after.json',import.meta.url),JSON.stringify(rows));
