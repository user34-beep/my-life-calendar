# My Life Calendar

A first working Life Calendar app built with React, TypeScript, Vite and Capacitor.

## Included in this version
- 90-year life calendar (editable from 50 to 110 years)
- Date-of-birth setup
- Weeks lived, weeks ahead and life progress
- Current-year progress
- Add and remove milestones
- Add a note to any week
- Dark and light themes
- Local device storage
- JSON backup export/import
- Android packaging configuration

## Requirements
- Node.js 20 or newer
- Android Studio (current stable)
- Android SDK installed through Android Studio

## Run on your computer
```bash
npm install
npm run dev
```
Open the local URL printed by Vite.

## Build the web app
```bash
npm run build
```

## Create the Android project (first time only)
```bash
npx cap add android
```

## Sync changes and open Android Studio
```bash
npm run android:sync
npx cap open android
```

## Build an APK in Android Studio
1. Wait for Gradle sync to finish.
2. Select **Build > Build Bundle(s) / APK(s) > Build APK(s)**.
3. When the build completes, click **locate** in the notification.
4. The debug APK is normally at `android/app/build/outputs/apk/debug/app-debug.apk`.
5. Copy it to your Android phone and install it. If Android asks, allow installation from that file manager.

For a shareable release APK, use **Build > Generate Signed Bundle / APK > APK** and create a signing key. Keep the keystore and passwords safe.

## Data and cloud backup
This first version stores data locally and supports manual JSON export/import. It does not yet connect to a cloud account. To move data between devices, export the JSON backup on one device and import it on the other.

## Notes
- Life expectancy is a personal planning horizon, not a prediction.
- The app currently creates regular app screens, not a live Android wallpaper service.
- Google Fonts are used for typography when internet is available; system fallback fonts are used offline.


## Android live wallpaper (v2)

Set your date of birth in the app, tap **Set as live wallpaper**, then confirm
**Set wallpaper** in Android's preview. The native wallpaper displays the
life-in-weeks grid and recalculates the current week automatically while active.
The app syncs your date of birth, lifespan, and theme to Android preferences.

GitHub Actions runs `scripts/patch-android-live-wallpaper.mjs` after creating
the Capacitor Android project and before syncing/building it.
