import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        hardwork: 'hardwork.html',
        download: 'downloadapp.html',
        leader: 'leader.html',
        friend: 'friend.html',
        clan: 'clan.html',
        account: 'account.html',
        plans: 'plans.html',
        review: 'review.html',
        aboutus: 'aboutus.html'
      }
    }
  }
});
