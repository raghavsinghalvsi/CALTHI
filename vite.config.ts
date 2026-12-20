import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        leader: 'leader.html',
        plans: 'plans.html',
        account: 'account.html',
        user: 'user.html',
        aboutus: 'aboutus.html',
        downloadapp: 'downloadapp.html'
      }
    }
  }
});
