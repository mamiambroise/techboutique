import {build} from 'esbuild'
await build({entryPoints:['app/client-simulation.js'],bundle:true,format:'iife',globalName:'SimShop',target:'es2020',minify:true,outfile:'public/simulation.js'})
