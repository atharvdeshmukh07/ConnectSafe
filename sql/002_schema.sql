-- 002_schema.sql
-- Core relational tables for cleaned flights and sampled connections

CREATE TABLE IF NOT EXISTS flights (
    flight_id            BIGSERIAL PRIMARY KEY,
    flight_date          DATE NOT NULL,
    carrier              TEXT NOT NULL,
    flight_number        TEXT NOT NULL,
    tail_number          TEXT,
    origin               CHAR(3) NOT NULL,
    dest                 CHAR(3) NOT NULL,
    sched_dep_min        SMALLINT NOT NULL CHECK (sched_dep_min BETWEEN 0 AND 1439),
    sched_arr_min        SMALLINT NOT NULL CHECK (sched_arr_min BETWEEN 0 AND 1439),
    sched_block_min      SMALLINT,
    arr_crosses_midnight BOOLEAN NOT NULL,
    dep_delay_min        REAL NOT NULL,
    arr_delay_min        REAL NOT NULL,
    source_file          TEXT NOT NULL,
    synthetic            BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS connections (
    conn_id          BIGSERIAL PRIMARY KEY,
    airport          CHAR(3) NOT NULL,
    inbound_id       BIGINT NOT NULL REFERENCES flights(flight_id),
    outbound_id      BIGINT NOT NULL REFERENCES flights(flight_id),
    outbound_date    DATE NOT NULL,
    layover_min      SMALLINT NOT NULL CHECK (layover_min BETWEEN 30 AND 240),
    same_carrier     BOOLEAN NOT NULL,
    same_tail        BOOLEAN NOT NULL,
    delay_gap_min    REAL NOT NULL,           -- D = DepDelay(f2) - ArrDelay(f1)
    split            TEXT NOT NULL CHECK (split IN ('train', 'calibration', 'test')),
    UNIQUE (inbound_id, outbound_id)
);
