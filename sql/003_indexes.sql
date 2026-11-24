-- 003_indexes.sql
-- Indexes for flight connection pairing and split evaluation

CREATE INDEX IF NOT EXISTS idx_flights_origin_date ON flights (origin, flight_date);
CREATE INDEX IF NOT EXISTS idx_flights_dest_date ON flights (dest, flight_date);
CREATE INDEX IF NOT EXISTS idx_flights_lookup ON flights (dest, sched_arr_min, flight_date);
CREATE INDEX IF NOT EXISTS idx_connections_split_airport ON connections (split, airport);
CREATE INDEX IF NOT EXISTS idx_connections_outbound_date ON connections (outbound_date);
