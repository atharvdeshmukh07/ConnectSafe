-- 010_candidate_connections.sql
-- Set-based candidate connection pairing query between inbound and outbound flights

SELECT
    f_in.dest AS airport,
    f_in.flight_id AS inbound_id,
    f_out.flight_id AS outbound_id,
    f_out.flight_date AS outbound_date,
    CASE
        WHEN f_out.sched_dep_min >= f_in.sched_arr_min THEN (f_out.sched_dep_min - f_in.sched_arr_min)
        ELSE (f_out.sched_dep_min + 1440 - f_in.sched_arr_min)
    END AS layover_min,
    (f_in.carrier = f_out.carrier) AS same_carrier,
    (f_in.tail_number IS NOT NULL AND f_in.tail_number = f_out.tail_number) AS same_tail,
    (f_out.dep_delay_min - f_in.arr_delay_min) AS delay_gap_min
FROM flights f_in
JOIN flights f_out
    ON f_in.dest = f_out.origin
    AND (
        -- Same day connection
        (f_out.flight_date = f_in.flight_date AND f_out.sched_dep_min >= f_in.sched_arr_min)
        OR
        -- Next day overnight connection
        (f_out.flight_date = f_in.flight_date + INTERVAL '1 day' AND f_out.sched_dep_min < f_in.sched_arr_min)
    )
WHERE
    CASE
        WHEN f_out.sched_dep_min >= f_in.sched_arr_min THEN (f_out.sched_dep_min - f_in.sched_arr_min)
        ELSE (f_out.sched_dep_min + 1440 - f_in.sched_arr_min)
    END BETWEEN 30 AND 240;
