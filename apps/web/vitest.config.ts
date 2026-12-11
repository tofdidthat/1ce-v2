// Behavior tests for the web app: real components in a happy-dom page, with
// the API answered by a fetch stub. `vite build` does not read this file.
import {defineConfig} from 'vitest/config';

export default defineConfig({
 esbuild:{jsx:'automatic'},
 test:{
  environment:'happy-dom',
  include:['test/dom/**/*.test.tsx'],
  env:{VITE_API_URL:'https://api.test'},
  restoreMocks:true,
  unstubGlobals:true
 }
});
