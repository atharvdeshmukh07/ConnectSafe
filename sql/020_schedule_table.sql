-- 020_schedule_table.sql
-- Typical weekly recurring flight schedule table

CREATE TABLE IF NOT EXISTS typical_schedule (
    airport       CHAR(3) NOT NULL,
    weekday       SMALLINT NOT NULL CHECK (weekday BETWEEN 0 AND 6),
    carrier       TEXT NOT NULL,
    flight_number TEXT NOT NULL,
    sched_dep_min SMALLINT NOT NULL CHECK (sched_dep_min BETWEEN 0 AND 1439),
    dest          CHAR(3) NOT NULL,
    support_days  INTEGER NOT NULL CHECK (support_days >= 1),
    PRIMARY KEY (airport, weekday, carrier, flight_number, sched_dep_min)
);

CREATE INDEX IF NOT EXISTS idx_typical_schedule_search ON typical_schedule (airport, weekday, sched_dep_min);
