# SaTzFlix

SaTzFlix 1.0 is a sideloadable Android app for phones and Android TV. It opens Cinejoy’s live homepage and in-app player, with a local shared watchlist, first-run preferences, and remote focus navigation. The catalog comes from the live website, so new titles can appear without an APK update. Playback and title availability depend on Cinejoy and its providers.

## Using the app

- On first launch, choose Cinejoy order, Movies first, or Shows first. Select the preferences button beside the SaTzFlix logo to change it later.
- Browse Home, Movies, Shows, and providers or use Search. On a title page, use its list button to save or remove the title. My List is shared on this installation and persists across launches.
- Select Play or an episode to open Cinejoy’s player. Back dismisses an app dialog, exits fullscreen, or goes to the preceding page. The Android TV launcher entry supports a remote; web controls can vary by player and device.
- The APK restricts top-level navigation to Cinejoy HTTPS pages, declines new windows and downloads, and uses a bundled advertising and tracking host list. First-party overlays and ads embedded in video can still appear. The list is packaged at build time. Refreshing it requires a new build.

## Build and install

Use JDK 17, the Android SDK with Platform 35, and the checked-in Gradle wrapper. From the repository root run:

~~~sh
./gradlew :app:assembleSideload :app:lintSideload
~~~

On Windows use `gradlew.bat`. The output is `app/build/outputs/apk/sideload/app-sideload.apk`. Version 1.0.3 uses package `app.satzflix.player`, version code 5, and requires Android 8.0 or newer. The sideload build disables debugging and uses the local Android debug signing identity to preserve upgrades from the earlier playback-test APK built on the same computer. A build on a different computer needs the same signing key to update it. A Play Store release needs a separate release-signing and distribution setup.

## Verification

- The original 0.1 prototype was tested by its owner in MuMu instance 0. The tester reported successful playback and saw no separate ads, pop-ups, or external launches in that session.
- For 1.0, browser integration checks exercised the actual bundled interface script against the public catalog in phone and TV viewport sizes. They covered preferences, shared-list selection and playback from a saved title, Movies and Shows navigation, search, episode selection, remote-style focus, seeking and fullscreen. Browser checks do not establish compatibility on physical Android devices.
- Android packaging, manifest, lint and signature checks are independent of those playback tests. Physical Android phone and TV testing of 1.0 remains pending.

## Credits and preview

The bundled [AdAway hosts list](https://adaway.org/hosts.txt) is distributed under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Its source header and contributor credits are included in the asset. The Android app adds a few explicit host rules.

The earlier [browser design preview](design-preview/index.html) uses a catalog snapshot and a [CC0 sample video](https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4). [Phone mockup](design-preview/Phone-preview.png) · [TV mockup](design-preview/TV-preview.png).
