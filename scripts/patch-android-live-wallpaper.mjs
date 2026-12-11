import fs from 'node:fs'
import path from 'node:path'

const androidRoot = path.resolve('android')
const appRoot = path.join(androidRoot, 'app')
const manifestPath = path.join(appRoot, 'src/main/AndroidManifest.xml')
const javaRoot = path.join(appRoot, 'src/main/java')
const resRoot = path.join(appRoot, 'src/main/res')

if (!fs.existsSync(manifestPath) || !fs.existsSync(javaRoot)) {
  throw new Error('Android project was not generated. Run npx cap add android first.')
}

function findFile(dir, name) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      const found = findFile(full, name)
      if (found) return found
    } else if (entry.name === name) return full
  }
  return null
}

const mainActivity = findFile(javaRoot, 'MainActivity.java')
if (!mainActivity) throw new Error('Could not find generated MainActivity.java')
const mainSource = fs.readFileSync(mainActivity, 'utf8')
const packageMatch = mainSource.match(/^package\s+([a-zA-Z0-9_.]+);/m)
if (!packageMatch) throw new Error('Could not determine Android package')
const packageName = packageMatch[1]
const packageDir = path.dirname(mainActivity)
fs.mkdirSync(path.join(resRoot, 'xml'), { recursive: true })
fs.mkdirSync(path.join(resRoot, 'values'), { recursive: true })

fs.writeFileSync(path.join(packageDir, 'LifeWallpaperPlugin.java'), `package ${packageName};

import android.app.WallpaperManager;
import android.content.ComponentName;
import android.content.Intent;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "LifeWallpaper")
public class LifeWallpaperPlugin extends Plugin {
    @PluginMethod
    public void setData(PluginCall call) {
        String dob = call.getString("dob", "");
        int lifespan = call.getInt("lifespan", 90);
        String theme = call.getString("theme", "dark");
        if (dob == null || dob.trim().isEmpty()) {
            call.reject("Date of birth is required");
            return;
        }
        getContext().getSharedPreferences("life_wallpaper", 0).edit()
            .putString("dob", dob).putInt("lifespan", lifespan).putString("theme", theme).apply();
        call.resolve();
    }

    @PluginMethod
    public void openPicker(PluginCall call) {
        try {
            Intent intent = new Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER);
            intent.putExtra(WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT,
                new ComponentName(getContext(), LifeCalendarWallpaperService.class));
            getActivity().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Unable to open Android live wallpaper picker", e);
        }
    }
}
`)

fs.writeFileSync(path.join(packageDir, 'LifeCalendarWallpaperService.java'), `package ${packageName};

import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.service.wallpaper.WallpaperService;
import android.view.SurfaceHolder;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

public class LifeCalendarWallpaperService extends WallpaperService {
    @Override public Engine onCreateEngine() { return new CalendarEngine(); }

    private class CalendarEngine extends Engine {
        private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final android.os.Handler handler = new android.os.Handler();
        private boolean visible = false;
        private final Runnable redraw = new Runnable() {
            @Override public void run() {
                if (visible) { drawFrame(); handler.postDelayed(this, 60000L); }
            }
        };

        @Override public void onVisibilityChanged(boolean isVisible) {
            visible = isVisible;
            handler.removeCallbacks(redraw);
            if (visible) handler.post(redraw);
        }
        @Override public void onSurfaceChanged(SurfaceHolder h, int f, int w, int ht) {
            super.onSurfaceChanged(h, f, w, ht);
            if (visible) drawFrame();
        }
        @Override public void onSurfaceDestroyed(SurfaceHolder h) {
            visible = false; handler.removeCallbacks(redraw); super.onSurfaceDestroyed(h);
        }
        @Override public void onDestroy() {
            visible = false; handler.removeCallbacks(redraw); super.onDestroy();
        }

        private void drawFrame() {
            SurfaceHolder holder = getSurfaceHolder();
            Canvas canvas = null;
            try { canvas = holder.lockCanvas(); if (canvas != null) render(canvas); }
            catch (Exception ignored) { }
            finally { if (canvas != null) holder.unlockCanvasAndPost(canvas); }
        }

        private void render(Canvas canvas) {
            android.content.SharedPreferences prefs = LifeCalendarWallpaperService.this.getSharedPreferences("life_wallpaper", 0);
            String dob = prefs.getString("dob", "");
            int lifespan = Math.max(50, Math.min(110, prefs.getInt("lifespan", 90)));
            boolean dark = !"light".equals(prefs.getString("theme", "dark"));
            int bg = dark ? Color.rgb(18,27,23) : Color.rgb(242,244,236);
            int primary = dark ? Color.rgb(232,238,229) : Color.rgb(36,49,40);
            int muted = dark ? Color.rgb(157,174,160) : Color.rgb(103,119,105);
            int lived = dark ? Color.rgb(158,187,128) : Color.rgb(105,139,83);
            int future = dark ? Color.rgb(54,69,59) : Color.rgb(213,220,205);
            int current = Color.rgb(238,196,112);

            canvas.drawColor(bg);
            float w = canvas.getWidth(), h = canvas.getHeight(), margin = w * .055f;
            paint.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
            paint.setTextSize(w * .043f); paint.setColor(muted);
            canvas.drawText("YOUR LIFE IN WEEKS", margin, h * .105f, paint);

            long livedWeeks = 0; int age = 0;
            if (dob != null && !dob.isEmpty()) {
                try {
                    LocalDate birth = LocalDate.parse(dob), today = LocalDate.now();
                    if (!birth.isAfter(today)) {
                        livedWeeks = Math.max(0, ChronoUnit.WEEKS.between(birth, today));
                        age = java.time.Period.between(birth, today).getYears();
                    }
                } catch (Exception ignored) { }
            }
            long totalWeeks = lifespan * 52L, safeLived = Math.min(totalWeeks, livedWeeks);
            paint.setColor(primary); paint.setTextSize(w * .085f);
            paint.setTypeface(Typeface.create("sans-serif", Typeface.NORMAL));
            canvas.drawText((dob == null || dob.isEmpty()) ? lifespan + " YEARS" : age + " YEARS", margin, h * .17f, paint);
            paint.setColor(muted); paint.setTextSize(w * .027f);
            canvas.drawText((dob == null || dob.isEmpty()) ? "ADD YOUR BIRTHDAY IN THE APP" :
                safeLived + " WEEKS LIVED  ·  " + Math.max(0, totalWeeks-safeLived) + " AHEAD", margin, h * .205f, paint);

            int cols = 52, rows = lifespan;
            float gap = Math.max(1.1f, w * .0030f);
            float cell = Math.min((w - margin*2 - gap*(cols-1))/cols, h*.0065f);
            float gridWidth = cols*cell + (cols-1)*gap, left = (w-gridWidth)/2f;
            float gridHeight = rows*cell + (rows-1)*gap, top = Math.max(h*.25f, (h-gridHeight)/2f);
            float radius = cell*.22f;
            for (int i=0; i<rows*cols; i++) {
                float x = left + (i%cols)*(cell+gap), y = top + (i/cols)*(cell+gap);
                paint.setColor(i<safeLived ? lived : (i==safeLived && safeLived<totalWeeks ? current : future));
                canvas.drawRoundRect(new RectF(x,y,x+cell,y+cell), radius, radius, paint);
            }
            paint.setColor(muted); paint.setTextSize(w*.025f);
            canvas.drawText(lifespan + " YEARS  ·  " + totalWeeks + " WEEKS", margin, Math.min(h*.92f, top+gridHeight+h*.03f), paint);
            paint.setTextSize(w*.023f); canvas.drawText("ONE WEEK AT A TIME", margin, h*.96f, paint);
            paint.setTextAlign(Paint.Align.RIGHT);
            canvas.drawText(String.format(java.util.Locale.US, "%.1f%%", safeLived*100.0/totalWeeks), w-margin, h*.96f, paint);
            paint.setTextAlign(Paint.Align.LEFT);
        }
    }
}
`)

updatedMain = mainSource
if (!updatedMain.includes('LifeWallpaperPlugin')) {
    updatedMain = updatedMain.replace(
        'import com.getcapacitor.BridgeActivity;',
        'import com.getcapacitor.BridgeActivity;\nimport ' + packageName + '.LifeWallpaperPlugin;'
    )
    updatedMain = updatedMain.replace(
        'public class MainActivity extends BridgeActivity {',
        `public class MainActivity extends BridgeActivity {\n    @Override public void onCreate(android.os.Bundle savedInstanceState) {\n        registerPlugin(LifeWallpaperPlugin.class);\n        super.onCreate(savedInstanceState);\n    }\n`
    )
    fs.writeFileSync(mainActivity, updatedMain)
}

manifestPath = path.join(appRoot, 'src/main/AndroidManifest.xml')
manifest = fs.readFileSync(manifestPath, 'utf8')
if (!manifest.includes('LifeCalendarWallpaperService')) {
    manifest = manifest.replace('</application>', `
        <service
            android:name="${packageName}.LifeCalendarWallpaperService"
            android:label="@string/life_wallpaper_name"
            android:permission="android.permission.BIND_WALLPAPER"
            android:exported="true">
            <intent-filter><action android:name="android.service.wallpaper.WallpaperService" /></intent-filter>
            <meta-data android:name="android.service.wallpaper" android:resource="@xml/life_calendar_wallpaper" />
        </service>
    </application>`)
}
fs.writeFileSync(manifestPath, manifest)
fs.writeFileSync(path.join(resRoot, 'xml/life_calendar_wallpaper.xml'), `<?xml version="1.0" encoding="utf-8"?>
<wallpaper xmlns:android="http://schemas.android.com/apk/res/android"
    android:description="@string/life_wallpaper_description" />
`)
const stringsPath = path.join(resRoot, 'values/strings.xml')
let strings = fs.existsSync(stringsPath) ? fs.readFileSync(stringsPath, 'utf8') : '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n</resources>\n'
if (!strings.includes('life_wallpaper_name')) {
    strings = strings.replace('</resources>', '    <string name="life_wallpaper_name">My Life Calendar</string>\n    <string name="life_wallpaper_description">A life-in-weeks calendar that updates automatically.</string>\n</resources>')
}
fs.writeFileSync(stringsPath, strings)
console.log('Native live wallpaper files added.')
