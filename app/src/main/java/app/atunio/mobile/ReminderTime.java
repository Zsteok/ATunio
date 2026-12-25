package app.atunio.mobile;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZonedDateTime;

final class ReminderTime {
    static final int DEFAULT = 9 * 60;

    static int minute(int value) {
        return value >= 0 && value < 1440 ? value : DEFAULT;
    }

    private static ZonedDateTime at(LocalDate date, int minute, ZonedDateTime now) {
        return date.atTime(LocalTime.ofSecondOfDay(minute(minute) * 60L)).atZone(now.getZone());
    }

    static boolean shouldDeliver(ZonedDateTime now, int minute, String sent, boolean allowed) {
        LocalDate today = now.toLocalDate();
        // Yesterday's alarm may arrive after midnight. Do not mark today's
        // reminder as delivered until today's chosen local time has arrived.
        return allowed && !today.toString().equals(sent) && !now.isBefore(at(today, minute, now));
    }

    static ZonedDateTime next(ZonedDateTime now, LocalDate first, int minute, String sent) {
        LocalDate date = first.isAfter(now.toLocalDate()) ? first : now.toLocalDate();
        ZonedDateTime candidate = at(date, minute, now);
        if (date.toString().equals(sent) || !candidate.isAfter(now)) {
            candidate = at(date.plusDays(1), minute, now);
        }
        return candidate;
    }
}
