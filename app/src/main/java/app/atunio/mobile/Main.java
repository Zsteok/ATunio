package app.atunio.mobile;

import android.Manifest;
import android.animation.ValueAnimator;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.animation.PathInterpolator;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayDeque;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

public class Main extends Activity {
    private static final String HOME = "file:///android_asset/index.html";
    private static final int PERMISSION = 2, EXPORT = 3, IMPORT = 4, SETTINGS = 5;
    private final ArrayDeque<String> pending = new ArrayDeque<>();
    private final ExecutorService files = Executors.newSingleThreadExecutor();
    private final Bridge bridge = new Bridge();
    private WebView web;
    private FrameLayout surface;
    private boolean loaded, choosing;
    private ValueAnimator barAnimator;
    private int barColor, keyboardInset;
    private Boolean lastLightBars;
    private String exportData;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        boolean light = Reminder.prefs(this).getBoolean("lightV13", !bridge.systemNight());
        barColor = light ? Color.WHITE : Color.BLACK;
        Strings.channel(this);
        if (state != null) choosing = state.getBoolean("choosing");
        exportData = (String) getLastNonConfigurationInstance();

        surface = new FrameLayout(this);
        web = new WebView(this);
        configureWebView();
        surface.addView(web);
        configureInsets();
        setContentView(surface);
        surfaceColor(barColor);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }
        web.loadUrl(HOME);
        handleIntent(getIntent());
        Reminder.ensureScheduled(this);
    }

    @Override protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        out.putBoolean("choosing", choosing);
    }

    @Override public Object onRetainNonConfigurationInstance() {
        // A large or private document should never be copied into a saved-state bundle.
        return exportData;
    }

    @SuppressLint("SetJavaScriptEnabled") // The bundled offline UI uses JS. No external page may navigate here.
    private void configureWebView() {
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true);
        }
        if (Build.VERSION.SDK_INT >= 35) {
            web.setRequestedFrameRate(View.REQUESTED_FRAME_RATE_CATEGORY_HIGH);
        }
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setWebChromeClient(new WebChromeClient());
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setBlockNetworkLoads(true);
        web.getSettings().setAllowContentAccess(false);
        web.getSettings().setAllowFileAccess(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view, String url) {
                if (!HOME.equals(url)) return;
                loaded = true;
                if (keyboardInset > 0) eval("setKeyboardInset(" + keyboardInset + ")");
                while (!pending.isEmpty()) eval(pending.removeFirst());
            }

            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }
        });
        web.addJavascriptInterface(bridge, "Native");
    }

    private void configureInsets() {
        if (Build.VERSION.SDK_INT < 30) return;
        Window window = getWindow();
        window.setDecorFitsSystemWindows(false);
        window.setSoftInputMode(android.view.WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING);
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);
        window.setNavigationBarContrastEnforced(false);
        surface.setOnApplyWindowInsetsListener((view, insets) -> {
            // Keep the scene and its scroll range stable. Only the foreground
            // dialog avoids the keyboard, excluding the system bar already paid for.
            Insets edges = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            if (view.getPaddingLeft() != edges.left || view.getPaddingTop() != edges.top
                    || view.getPaddingRight() != edges.right || view.getPaddingBottom() != edges.bottom) {
                view.setPadding(edges.left, edges.top, edges.right, edges.bottom);
            }
            int next = Math.max(0, insets.getInsets(WindowInsets.Type.ime()).bottom - edges.bottom);
            if (next != keyboardInset) {
                keyboardInset = next;
                if (loaded) eval("setKeyboardInset(" + next + ")");
            }
            return WindowInsets.CONSUMED;
        });
    }

    private void surfaceColor(int color) {
        barColor = color;
        boolean light = Color.red(color) > 154;
        Window window = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController controller = window.getInsetsController();
            int icons = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                    | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if (controller != null && (lastLightBars == null || lastLightBars != light)) {
                controller.setSystemBarsAppearance(light ? icons : 0, icons);
                lastLightBars = light;
            }
        } else {
            window.setStatusBarColor(color);
            window.setNavigationBarColor(color);
            if (lastLightBars == null || lastLightBars != light) {
                window.getDecorView().setSystemUiVisibility(light
                        ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0);
                lastLightBars = light;
            }
        }
        surface.setBackgroundColor(color);
        // Only animate the inset strips. The page draws its own opaque background.
        if (color == Color.WHITE || color == Color.BLACK) web.setBackgroundColor(color);
    }

    private void handleIntent(Intent intent) {
        if (intent != null && Reminder.OPEN.equals(intent.getAction())) {
            intent.setAction(Intent.ACTION_MAIN);
            eval("openReminderList()");
        }
    }

    @Override public void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIntent(intent);
    }

    private void eval(String js) {
        if (isDestroyed() || isFinishing()) return;
        if (loaded) web.evaluateJavascript(js, null);
        else pending.addLast(js);
    }

    private void message(int key) {
        eval("toast(" + JSONObject.quote(Strings.get(this, key)) + ")");
    }

    @Override public void onResume() {
        super.onResume();
        if (loaded) eval("refreshApp()");
    }

    @Override public void onConfigurationChanged(Configuration config) {
        super.onConfigurationChanged(config);
        Strings.channel(this);
        if (loaded) eval("refreshApp()");
    }

    private void back() {
        if (loaded) eval("goBack()");
        else finish();
    }

    @Override public void onBackPressed() {
        back();
    }

    @Override protected void onDestroy() {
        if (barAnimator != null) barAnimator.cancel();
        files.shutdown();
        pending.clear();
        surface.removeView(web);
        web.removeJavascriptInterface("Native");
        web.destroy();
        super.onDestroy();
    }

    private void notificationSettings(boolean channel) {
        Intent intent = new Intent(channel ? Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS
                : Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
        if (channel) intent.putExtra(Settings.EXTRA_CHANNEL_ID, Reminder.CHANNEL);
        try {
            startActivityForResult(intent, SETTINGS);
        } catch (ActivityNotFoundException e) {
            message(2);
        }
    }

    private void applyNotifications(boolean enabled) {
        Reminder.prefs(this).edit().putBoolean("enabled", enabled)
                .remove("permissionDenied").apply();
        Reminder.schedule(this);
        eval("refreshApp()");
        message(enabled ? 3 : 4);
    }

    private void requestNotifications(boolean enabled) {
        if (!enabled) {
            applyNotifications(false);
            return;
        }
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
            if (Reminder.prefs(this).getBoolean("permissionDenied", false)
                    && !shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)) {
                notificationSettings(false);
            } else {
                requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, PERMISSION);
            }
            return;
        }
        Strings.channel(this);
        if (!Reminder.allowed(this)) {
            notificationSettings(getSystemService(NotificationManager.class).areNotificationsEnabled());
            return;
        }
        applyNotifications(true);
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] result) {
        super.onRequestPermissionsResult(code, permissions, result);
        if (code != PERMISSION) return;
        if (result.length > 0 && result[0] == PackageManager.PERMISSION_GRANTED) {
            requestNotifications(true);
        } else {
            if (result.length > 0) Reminder.prefs(this).edit().putBoolean("permissionDenied", true).apply();
            eval("refreshApp()");
            message(2);
        }
    }

    public class Bridge {
        @JavascriptInterface public int reminderMinute() {
            return Reminder.minute(Main.this);
        }

        @JavascriptInterface public void setReminderMinute(int value) {
            if (value < 0 || value >= 1440 || value == Reminder.minute(Main.this)) return;
            Reminder.prefs(Main.this).edit().putInt("reminderMinute", value).apply();
            Reminder.schedule(Main.this);
        }

        @JavascriptInterface public String language() {
            return Reminder.prefs(Main.this).getString("language", "system");
        }

        @JavascriptInterface public String systemLanguage() {
            return Strings.system(Main.this);
        }

        @JavascriptInterface public void setLanguage(String id) {
            if (!"system".equals(id) && !Strings.tags.contains(id)) return;
            Reminder.prefs(Main.this).edit().putString("language", id).apply();
            Strings.channel(Main.this);
        }

        @JavascriptInterface public boolean systemNight() {
            return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                    == Configuration.UI_MODE_NIGHT_YES;
        }

        @JavascriptInterface public void bars(boolean light, boolean animated) {
            runOnUiThread(() -> {
                if (isDestroyed()) return;
                Reminder.prefs(Main.this).edit().putBoolean("lightV13", light).apply();
                if (barAnimator != null) barAnimator.cancel();
                int to = light ? Color.WHITE : Color.BLACK;
                if (!animated || barColor == to) {
                    surfaceColor(to);
                    return;
                }
                barAnimator = ValueAnimator.ofArgb(barColor, to);
                barAnimator.setDuration(150);
                barAnimator.setInterpolator(new PathInterpolator(.18f, .72f, .26f, 1f));
                barAnimator.addUpdateListener(a -> surfaceColor((Integer) a.getAnimatedValue()));
                barAnimator.start();
            });
        }

        @JavascriptInterface public void leave() {
            runOnUiThread(Main.this::finish);
        }

        @JavascriptInterface public boolean enabled() {
            return Reminder.enabled(Main.this);
        }

        @JavascriptInterface public void enable(boolean value) {
            runOnUiThread(() -> requestNotifications(value));
        }

        @JavascriptInterface public void sync(String dates) {
            Reminder.sync(Main.this, dates);
        }

        @JavascriptInterface public void save(String name, String content) {
            runOnUiThread(() -> chooseDocument(name, content));
        }

        @JavascriptInterface public void read() {
            runOnUiThread(() -> chooseDocument(null, null));
        }
    }

    private void chooseDocument(String name, String content) {
        if (choosing || isDestroyed()) return;
        boolean writing = name != null;
        Intent intent = new Intent(writing ? Intent.ACTION_CREATE_DOCUMENT : Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE);
        if (writing) {
            intent.setType(name.endsWith(".ics") ? "text/calendar" : "application/json");
            intent.putExtra(Intent.EXTRA_TITLE, name);
        } else {
            intent.setType("*/*");
        }
        choosing = true;
        exportData = content;
        try {
            startActivityForResult(intent, writing ? EXPORT : IMPORT);
        } catch (ActivityNotFoundException | SecurityException e) {
            choosing = false;
            exportData = null;
            message(6);
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent intent) {
        super.onActivityResult(request, result, intent);
        if (request == SETTINGS) {
            // Settings may return RESULT_CANCELED even when the user granted access.
            if (Reminder.allowed(this)) applyNotifications(true);
            else {
                eval("refreshApp()");
                message(2);
            }
            return;
        }
        if (request != EXPORT && request != IMPORT) return;
        choosing = false;
        final String content = exportData;
        exportData = null;
        if (result != RESULT_OK) return;
        Uri uri = intent == null ? null : intent.getData();
        // On process recreation never truncate a destination if the payload was lost.
        if (uri == null || !ContentResolver.SCHEME_CONTENT.equals(uri.getScheme())
                || (request == EXPORT && content == null)) {
            message(6);
            return;
        }
        files.execute(() -> {
            try {
                if (request == EXPORT) {
                    try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                        DocumentCodec.write(out, content);
                    }
                    runOnUiThread(() -> message(5));
                } else {
                    String js;
                    try (InputStream in = getContentResolver().openInputStream(uri)) {
                        js = "restore(" + JSONObject.quote(DocumentCodec.read(in)) + ")";
                    }
                    runOnUiThread(() -> eval(js));
                }
            } catch (Exception e) {
                runOnUiThread(() -> message(6));
            }
        });
    }
}
