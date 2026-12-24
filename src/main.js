if (location.hash === '#dev') import('./dev.js').then(m => m.dev()).catch(e => { console.log('BOOT', e.stack); });
