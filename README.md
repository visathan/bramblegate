# Bramblegate
- `web/`: the whole game. `sim.js` holds rules and balance numbers, `art.js` the drawings, `sound.js` the music score, instruments and effects, `main.js` screens and touch input. Serve the folder and open index.html to play.
- `android/`: app wrapper. Open it in Android Studio, or run `gradle assembleDebug`. It packs `web/` into the app.
- Signing: the shared test key (`android/test.keystore`) and the built APKs are kept outside this repository. Put the key back in `android/` to build an update that installs over an earlier test build. The Play Store needs a private key and an .aab build.
