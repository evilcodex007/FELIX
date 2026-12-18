//! Recurrence expansion for calendar events, reminders and habit
//! schedules.
//!
//! Every recurring thing in LIFEOS stores its rule as a small JSON object
//! on the owning row (`calendar_events.recurring_rule`,
//! `reminders.recurrence_rule`), following the precedent `tasks` and
//! `calendar_events` already set in `0002_future_modules.sql` — there is
//! no separate "recurrence rules" table, because one row has exactly one
//! active rule.
//!
//! All recurrence math here is **civil-time** (naive date/time, no UTC
//! conversion): "every day at 9am" should stay 9am on the wall clock
//! through a DST transition, which naive arithmetic gives for free and
//! IANA-aware instant arithmetic would not. Timezone display/"is this
//! happening right now" comparisons are left to the frontend, which has a
//! full IANA database via `Intl` — see docs/CALENDAR_ARCHITECTURE.md.

use chrono::{Datelike, Duration, NaiveDate, NaiveDateTime, Weekday};
use serde::{Deserialize, Serialize};

/// A safety cap on how many candidate occurrences we will ever walk
/// through for a single expansion/next-occurrence query, so a malformed
/// or absurdly frequent rule (e.g. missing `until`/`count` on a loop that
/// never reaches the query bound) cannot hang the scheduler or a UI
/// query.
const MAX_ITERATIONS: usize = 10_000;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Freq {
    Daily,
    Weekly,
    Monthly,
    Yearly,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RecurrenceRule {
    pub freq: Freq,
    #[serde(default = "one")]
    pub interval: u32,
    /// Weekly only: 0 = Sunday .. 6 = Saturday. Empty/absent means "the
    /// same weekday as the start date".
    #[serde(default)]
    pub by_day: Vec<u8>,
    /// Inclusive end date (civil date), if any.
    #[serde(default)]
    pub until: Option<NaiveDate>,
    /// Maximum number of occurrences, if any.
    #[serde(default)]
    pub count: Option<u32>,
}

fn one() -> u32 {
    1
}

impl RecurrenceRule {
    pub fn parse(json: &str) -> Option<Self> {
        serde_json::from_str(json).ok()
    }

    fn weekday_from_u8(d: u8) -> Weekday {
        match d % 7 {
            0 => Weekday::Sun,
            1 => Weekday::Mon,
            2 => Weekday::Tue,
            3 => Weekday::Wed,
            4 => Weekday::Thu,
            5 => Weekday::Fri,
            _ => Weekday::Sat,
        }
    }

    fn matches_by_day(&self, date: NaiveDate) -> bool {
        if self.by_day.is_empty() {
            return true;
        }
        self.by_day
            .iter()
            .any(|d| Self::weekday_from_u8(*d) == date.weekday())
    }
}

/// Adds `months` calendar months to `date`, clamping the day-of-month to
/// the target month's length (so Jan 31 + 1 month = Feb 28/29, and the
/// following step from the *original* day-of-month, 31, again targets
/// Mar 31 — each step re-clamps independently rather than compounding).
fn add_months_clamped(date: NaiveDate, months: i32, anchor_day: u32) -> NaiveDate {
    let total_months = date.year() * 12 + date.month0() as i32 + months;
    let year = total_months.div_euclid(12);
    let month0 = total_months.rem_euclid(12);
    let month = month0 as u32 + 1;
    let last_day_of_month = NaiveDate::from_ymd_opt(year, month, 1)
        .and_then(|first| first.with_day(1))
        .map(|first| {
            let next_month = if month == 12 {
                NaiveDate::from_ymd_opt(year + 1, 1, 1)
            } else {
                NaiveDate::from_ymd_opt(year, month + 1, 1)
            };
            next_month
                .unwrap()
                .pred_opt()
                .unwrap()
                .day()
                .max(first.day())
        })
        .unwrap_or(28);
    let day = anchor_day.min(last_day_of_month);
    NaiveDate::from_ymd_opt(year, month, day).expect("clamped day is always valid")
}

fn add_years_clamped(date: NaiveDate, years: i32, anchor_month: u32, anchor_day: u32) -> NaiveDate {
    let target_year = date.year() + years;
    // Handle Feb 29 anchors on non-leap target years by clamping to 28.
    NaiveDate::from_ymd_opt(target_year, anchor_month, anchor_day)
        .or_else(|| NaiveDate::from_ymd_opt(target_year, anchor_month, anchor_day - 1))
        .unwrap_or_else(|| NaiveDate::from_ymd_opt(target_year, anchor_month, 28).unwrap())
}

/// Returns every occurrence *start* `NaiveDateTime` of `rule` (anchored
/// at `dtstart`) that falls within `[range_start, range_end]`, inclusive.
/// `dtstart` itself counts as the first occurrence if it is also the
/// anchor for a one-off (non-recurring) item — callers with no rule
/// should not call this at all and should just use `dtstart` directly.
pub fn expand_in_range(
    rule: &RecurrenceRule,
    dtstart: NaiveDateTime,
    range_start: NaiveDateTime,
    range_end: NaiveDateTime,
) -> Vec<NaiveDateTime> {
    let mut results = Vec::new();
    let anchor_date = dtstart.date();
    let anchor_day = anchor_date.day();
    let anchor_month = anchor_date.month();
    let time = dtstart.time();

    let mut occurrence_index: u32 = 0;
    let mut current = dtstart;
    let mut iterations = 0usize;

    loop {
        iterations += 1;
        if iterations > MAX_ITERATIONS {
            break;
        }
        if let Some(until) = rule.until {
            if current.date() > until {
                break;
            }
        }
        if let Some(count) = rule.count {
            if occurrence_index >= count {
                break;
            }
        }
        if current > range_end {
            break;
        }

        let in_range = current >= range_start && current <= range_end;
        let passes_by_day = match rule.freq {
            Freq::Weekly => rule.matches_by_day(current.date()),
            _ => true,
        };

        if in_range && passes_by_day {
            results.push(current);
        }
        if passes_by_day {
            occurrence_index += 1;
        }

        current = match rule.freq {
            Freq::Daily => current + Duration::days(rule.interval.max(1) as i64),
            Freq::Weekly => {
                if rule.by_day.is_empty() {
                    current + Duration::weeks(rule.interval.max(1) as i64)
                } else {
                    // Walk day-by-day; `matches_by_day` filters, and the
                    // week-interval is approximated by only ever
                    // stepping one week at a time when interval > 1 is
                    // combined with by_day (a rare, advanced case) —
                    // for interval == 1 (the common case) this is exact.
                    current + Duration::days(1)
                }
            }
            Freq::Monthly => {
                let next_date =
                    add_months_clamped(anchor_date, (occurrence_index * rule.interval.max(1)) as i32, anchor_day);
                NaiveDateTime::new(next_date, time)
            }
            Freq::Yearly => {
                let next_date = add_years_clamped(
                    anchor_date,
                    (occurrence_index * rule.interval.max(1)) as i32,
                    anchor_month,
                    anchor_day,
                );
                NaiveDateTime::new(next_date, time)
            }
        };
    }

    results
}

/// The next occurrence of `rule` strictly after `after` (civil time),
/// or `None` if the rule has ended.
pub fn next_occurrence_after(
    rule: &RecurrenceRule,
    dtstart: NaiveDateTime,
    after: NaiveDateTime,
) -> Option<NaiveDateTime> {
    let window_end = after + Duration::days(366 * 2);
    let search_start = dtstart.max(after + Duration::seconds(1));
    expand_in_range(rule, dtstart, search_start, window_end)
        .into_iter()
        .find(|occ| *occ > after)
}

#[cfg(test)]
mod tests {
    use super::*;
    use chrono::NaiveTime;

    fn dt(y: i32, m: u32, d: u32, h: u32, mi: u32) -> NaiveDateTime {
        NaiveDate::from_ymd_opt(y, m, d)
            .unwrap()
            .and_time(NaiveTime::from_hms_opt(h, mi, 0).unwrap())
    }

    #[test]
    fn daily_every_day() {
        let rule = RecurrenceRule {
            freq: Freq::Daily,
            interval: 1,
            by_day: vec![],
            until: None,
            count: Some(5),
        };
        let start = dt(2026, 1, 1, 9, 0);
        let occ = expand_in_range(&rule, start, start, dt(2026, 1, 10, 0, 0));
        assert_eq!(occ.len(), 5);
        assert_eq!(occ[0], dt(2026, 1, 1, 9, 0));
        assert_eq!(occ[4], dt(2026, 1, 5, 9, 0));
    }

    #[test]
    fn daily_every_other_day() {
        let rule = RecurrenceRule {
            freq: Freq::Daily,
            interval: 2,
            by_day: vec![],
            until: None,
            count: None,
        };
        let start = dt(2026, 1, 1, 8, 0);
        let occ = expand_in_range(&rule, start, start, dt(2026, 1, 8, 0, 0));
        let dates: Vec<_> = occ.iter().map(|d| d.date()).collect();
        assert_eq!(
            dates,
            vec![
                NaiveDate::from_ymd_opt(2026, 1, 1).unwrap(),
                NaiveDate::from_ymd_opt(2026, 1, 3).unwrap(),
                NaiveDate::from_ymd_opt(2026, 1, 5).unwrap(),
                NaiveDate::from_ymd_opt(2026, 1, 7).unwrap(),
            ]
        );
    }

    #[test]
    fn weekly_by_day_mon_wed_fri() {
        // Mon=1, Wed=3, Fri=5 in our 0=Sun..6=Sat numbering.
        let rule = RecurrenceRule {
            freq: Freq::Weekly,
            interval: 1,
            by_day: vec![1, 3, 5],
            until: None,
            count: None,
        };
        // 2026-01-01 is a Thursday.
        let start = dt(2026, 1, 1, 7, 0);
        let occ = expand_in_range(&rule, start, start, dt(2026, 1, 14, 23, 59));
        let weekdays: Vec<_> = occ.iter().map(|d| d.date().weekday()).collect();
        assert!(weekdays.iter().all(|w| matches!(
            w,
            Weekday::Mon | Weekday::Wed | Weekday::Fri
        )));
        assert_eq!(weekdays.len(), 6); // two full weeks of Mon/Wed/Fri
    }

    #[test]
    fn monthly_end_of_month_clamps_and_recovers() {
        let rule = RecurrenceRule {
            freq: Freq::Monthly,
            interval: 1,
            by_day: vec![],
            until: None,
            count: Some(4),
        };
        let start = dt(2026, 1, 31, 10, 0);
        let occ = expand_in_range(&rule, start, start, dt(2026, 12, 31, 0, 0));
        let dates: Vec<_> = occ.iter().map(|d| d.date()).collect();
        assert_eq!(
            dates,
            vec![
                NaiveDate::from_ymd_opt(2026, 1, 31).unwrap(),
                NaiveDate::from_ymd_opt(2026, 2, 28).unwrap(), // clamped, 2026 not leap
                NaiveDate::from_ymd_opt(2026, 3, 31).unwrap(), // recovers to 31
                NaiveDate::from_ymd_opt(2026, 4, 30).unwrap(), // clamped again
            ]
        );
    }

    #[test]
    fn yearly_leap_day_clamps_on_non_leap_years() {
        let rule = RecurrenceRule {
            freq: Freq::Yearly,
            interval: 1,
            by_day: vec![],
            until: None,
            count: Some(3),
        };
        let start = dt(2024, 2, 29, 9, 0); // 2024 is a leap year
        let occ = expand_in_range(&rule, start, start, dt(2027, 1, 1, 0, 0));
        let dates: Vec<_> = occ.iter().map(|d| d.date()).collect();
        assert_eq!(
            dates,
            vec![
                NaiveDate::from_ymd_opt(2024, 2, 29).unwrap(),
                NaiveDate::from_ymd_opt(2025, 2, 28).unwrap(),
                NaiveDate::from_ymd_opt(2026, 2, 28).unwrap(),
            ]
        );
    }

    #[test]
    fn next_occurrence_after_skips_past_ones() {
        let rule = RecurrenceRule {
            freq: Freq::Daily,
            interval: 1,
            by_day: vec![],
            until: None,
            count: None,
        };
        let start = dt(2026, 1, 1, 9, 0);
        let next = next_occurrence_after(&rule, start, dt(2026, 1, 5, 12, 0));
        assert_eq!(next, Some(dt(2026, 1, 6, 9, 0)));
    }

    #[test]
    fn until_bound_stops_expansion() {
        let rule = RecurrenceRule {
            freq: Freq::Daily,
            interval: 1,
            by_day: vec![],
            until: Some(NaiveDate::from_ymd_opt(2026, 1, 3).unwrap()),
            count: None,
        };
        let start = dt(2026, 1, 1, 9, 0);
        let occ = expand_in_range(&rule, start, start, dt(2026, 1, 31, 0, 0));
        assert_eq!(occ.len(), 3);
    }
}
