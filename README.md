# SaTzFlix

A phone and TV design preview for browsing Cinejoy's public catalog. Open [the preview](design-preview/index.html) in a local browser after downloading or cloning this repository. Catalog artwork loads over the internet.

The preview includes first-run preferences, search, a single watchlist per installation, and an in-page player with a CC0 sample clip from [MDN](https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4). The catalog is a snapshot. The preview does not stream Cinejoy titles.

## Playback requirements

Use Cinejoy's player controls inside SaTzFlix. Keep the full catalog and prevent playback taps from opening external websites or apps. Separate ads and pop-ups are excluded. Ads stitched into the video are accepted.

Two short browser tests confirmed playback startup for Whalefall and Trinity S1E1. An Android phone playback-test APK now builds. The tester reported that the APK worked in MuMu Player instance 0. Physical phone and Android TV playback remain untested. During that MuMu test, the tester saw no separate ads, pop-ups, or links that opened another app. The titles, controls exercised, and session length were not specified.

[Phone layout](design-preview/Phone-preview.png) · [TV layout](design-preview/TV-preview.png) · [First-run screen](design-preview/First-run-preview.png)

## Android phone playback test

Build with JDK 17, Android SDK Platform 35, and the Gradle wrapper: `./gradlew :app:assembleDebug` (Windows: `gradlew.bat :app:assembleDebug`). The signed debug APK is at `app/build/outputs/apk/debug/app-debug.apk`.

The test launcher opens Cinejoy's public catalog or either test title in an Android WebView. It uses Cinejoy's own controls. New windows and external app launches are disabled. A small host denylist covers selected advertising and tracking domains. Coverage of separate ads and overlays remains unverified. This build does not include uBlock Origin. The native build exercises playback before integrating the custom home and shared watchlist from the design preview.

On the phone, open **Movie: Whalefall**, tap Play, seek forward, enter fullscreen, and press Back. Then open **Series: Trinity**, play episode 1, and switch to episode 2. Report the phone model, Android version, and the first action that fails or opens an unexpected page.
