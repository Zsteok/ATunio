package app.atunio.mobile;

import java.time.LocalDate;
import java.time.ZonedDateTime;
import org.junit.Test;
import static org.junit.Assert.*;

public class ReminderTimeTest {
    private static void test(String now, String date, int min, String sent, String expected) {
        ZonedDateTime actual = ReminderTime.next(
                ZonedDateTime.parse(now), LocalDate.parse(date), min, sent);
        assertEquals(ZonedDateTime.parse(expected), actual);
    }

    @Test public void nextLocalCheckHandlesLeapDatesAndClockChanges() {
        String ny = "[America/New_York]";
        test("2026-02-28T23:59Z","2026-02-27",0,"","2026-03-01T00:00Z");
        test("2026-12-31T23:58Z","2026-12-29",1439,"2026-12-31","2027-01-01T23:59Z");
        test("2026-12-31T00:00Z","2027-03-18",607,"","2027-03-18T10:07Z");
        test("2026-03-07T14:00-05:00"+ny,"2026-03-05",540,"","2026-03-08T09:00-04:00"+ny);
        test("2026-03-08T00:00-05:00"+ny,"2026-03-07",150,"","2026-03-08T03:30-04:00"+ny);
        test("2026-11-01T01:15-05:00"+ny,"2026-11-01",90,"2026-11-01","2026-11-02T01:30-05:00"+ny);
        test("2028-02-28T23:45+08:00","2028-02-29",481,"","2028-02-29T08:01+08:00");
        test("2028-02-29T08:01+08:00","2028-02-29",481,"","2028-03-01T08:01+08:00");
        test("2026-12-30T09:00Z","2026-12-29",540,"","2026-12-31T09:00Z");
        test("2026-12-30T08:00Z","2026-12-29",540,"","2026-12-30T09:00Z");
    }

    @Test public void delayedAlarmAfterMidnightDoesNotConsumeTodaysReminder() {
        ZonedDateTime early = ZonedDateTime.parse("2026-12-31T00:03+08:00");
        assertFalse(ReminderTime.shouldDeliver(early, 540, "", true));
        assertTrue(ReminderTime.shouldDeliver(early, 0, "2026-12-30", true));
        assertTrue(ReminderTime.shouldDeliver(early.plusHours(9), 540, "", true));
        assertFalse(ReminderTime.shouldDeliver(early.plusHours(9), 540, "2026-12-31", true));
    }

    @Test public void mutedChannelDoesNotCountAsDelivered() {
        ZonedDateTime due = ZonedDateTime.parse("2026-12-31T09:00+08:00");
        assertFalse(ReminderTime.shouldDeliver(due, 540, "", false));
        assertTrue(ReminderTime.shouldDeliver(due, 540, "", true));
    }

    @Test public void daylightSavingUsesTheSameInstantForSchedulingAndDelivery() {
        ZonedDateTime gap = ZonedDateTime.parse("2026-03-08T03:15-04:00[America/New_York]");
        assertFalse(ReminderTime.shouldDeliver(gap, 150, "", true));
        assertTrue(ReminderTime.shouldDeliver(gap.plusMinutes(15), 150, "", true));
        ZonedDateTime repeated = ZonedDateTime.parse("2026-11-01T01:15-05:00[America/New_York]");
        assertTrue(ReminderTime.shouldDeliver(repeated, 90, "", true));
        assertFalse(ReminderTime.shouldDeliver(repeated, 90, "2026-11-01", true));
    }

    @Test public void invalidValuesFallBackToNine() {
        assertEquals(540, ReminderTime.minute(-1));
        assertEquals(540, ReminderTime.minute(1440));
        assertEquals(0, ReminderTime.minute(0));
        assertEquals(1439, ReminderTime.minute(1439));
    }
}
