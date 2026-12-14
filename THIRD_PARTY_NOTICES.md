# Third-party notices

This application is GPL-3.0-or-later. JavaScript dependencies are locked in package-lock.json.

- Liblouis 3.40.0: LGPL-2.1-or-later for the library; preserve the per-table licenses and headers. The complete corresponding release source is included as engine/bundle/upstream-source.tar.gz and in the deployed vendor/modern-engine directory. COPYING, COPYING.LESSER and AUTHORS accompany it. engine/source-lock.json records the source commit and verified upstream release digest.
- Emscripten 7.0.5 runtime: MIT / University of Illinois NCSA licenses, included as engine/bundle/EMSCRIPTEN-LICENSE.txt. The SDK source commit and archive digest are pinned in engine/source-lock.json; scripts/build-liblouis.sh records the build procedure.
- docx: MIT; mammoth: BSD-2-Clause; Vite: MIT. Transitive notices remain in their distributions. npm ci reproduces the dependency tree.
- Mozilla PDF.js: Apache-2.0. pdf-lib, its standard fonts package and its UPNG fork: MIT. Their licenses and PDF.js resource notices accompany the deployment in `vendor/pdf`.

The previous liblouis/liblouis-build npm packages are removed from current development. Historical releases retain their original notices.
