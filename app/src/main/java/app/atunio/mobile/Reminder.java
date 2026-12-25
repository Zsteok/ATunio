package app.atunio.mobile;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.util.Log;

import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.ZonedDateTime;
import org.json.JSONArray;
import org.json.JSONException;

public class Reminder extends BroadcastReceiver {
    static final String OPEN = "app.atunio.mobile.SHOW_DUE";
    static final String CHANNEL = "due";

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("local", Context.MODE_PRIVATE);
    }

    static int minute(Context c) {
        return ReminderTime.minute(prefs(c).getInt("reminderMinute", ReminderTime.DEFAULT));
    }

    static boolean allowed(Context context) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        NotificationChannel channel = manager.getNotificationChannel(CHANNEL);
        return manager.areNotificationsEnabled() && channel != null
                && channel.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    static boolean enabled(Context context) {
        return prefs(context).getBoolean("enabled", false) && allowed(context);
    }

    // Preserve an existing late alarm when returning to the foreground.
    static synchronized void ensureScheduled(Context c) {
        if (!prefs(c).getBoolean("enabled", false)) return;
        PendingIntent existing = PendingIntent.getBroadcast(c, 0, new Intent(c, Reminder.class),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_NO_CREATE);
        if (existing == null) schedule(c);
    }

    static void schedule(Context c) {
        check(c, false);
    }

    static synchronized void sync(Context c, String dates) {
        SharedPreferences s = prefs(c);
        if (dates.equals(s.getString("dates", "[]"))) {
            ensureScheduled(c);
            return;
        }
        s.edit().putString("dates", dates).apply();
        c.getSystemService(NotificationManager.class).cancel(1);
        schedule(c);
    }

    private static synchronized void check(Context c, boolean deliver) {
        SharedPreferences s = prefs(c);
        AlarmManager alarm = c.getSystemService(AlarmManager.class);
        PendingIntent check = PendingIntent.getBroadcast(c, 0, new Intent(c, Reminder.class),
                PendingIntent.FLAG_IMMUTABLE);
        NotificationManager manager = c.getSystemService(NotificationManager.class);
        alarm.cancel(check);
        if (!s.getBoolean("enabled", false)) {
            check.cancel();
            manager.cancel(1);
            return;
        }

        ZonedDateTime now = ZonedDateTime.now();
        LocalDate today = now.toLocalDate(), first = null;
        int count = 0;
        try {
            JSONArray dates = new JSONArray(s.getString("dates", "[]"));
            for (int k = 0; k < dates.length(); k++) {
                try {
                    LocalDate start = LocalDate.parse(dates.optString(k));
                    if (first == null || start.isBefore(first)) first = start;
                    if (!start.isAfter(today)) count++;
                } catch (DateTimeException ignored) {
                    // Other entries can still be valid.
                }
            }
        } catch (JSONException e) {
            Log.w("ATunio", "Invalid reminder dates");
        }
        if (count == 0) manager.cancel(1);
        if (first == null) {
            check.cancel();
            return;
        }
        String sent = s.getString("delivered", "");
        int minute = minute(c);
        if (deliver && count > 0) {
            Strings.channel(c);
            if (ReminderTime.shouldDeliver(now, minute, sent, allowed(c))) {
                Intent target = new Intent(c, Main.class).setAction(OPEN)
                        .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
                PendingIntent open = PendingIntent.getActivity(c, 1, target,
                        PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
                try {
                    manager.notify(1, new Notification.Builder(c, CHANNEL)
                            .setSmallIcon(android.R.drawable.ic_popup_reminder)
                            .setContentTitle("ATunio · " + Strings.get(c, 0))
                            .setContentText(Strings.get(c, 1).replace("{0}", Integer.toString(count)))
                            .setAutoCancel(true).setContentIntent(open).build());
                    sent = today.toString();
                    s.edit().putString("delivered", sent).apply();
                } catch (SecurityException e) {
                    Log.i("ATunio", "Notifications unavailable");
                }
            }
        }
        ZonedDateTime next = ReminderTime.next(now, first, minute, sent);
        alarm.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.toInstant().toEpochMilli(), check);
    }

    @Override public void onReceive(Context context, Intent intent) {
        check(context, intent.getAction() == null);
    }
}
