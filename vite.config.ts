import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig(({ mode }) =>
  mode === 'offline'
    ? {
        plugins: [viteSingleFile({ outputFileName: 'Orbita.html' })],
        build: { outDir: 'offline' },
      }
    : {
        build: {
          rolldownOptions: {
            output: {
              codeSplitting: {
                groups: [{ name: 'three-core', test: /three\.core\.js/ }],
              },
            },
          },
        },
      },
)
