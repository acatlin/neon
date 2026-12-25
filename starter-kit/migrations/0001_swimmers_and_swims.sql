-- 0001: the two tables the swim store needs.
--
-- The rules live in the table, not only in the code that writes to it. A
-- bug, a retry, a careless script or a confused model can each get past
-- application code. None of them gets past a constraint.

CREATE TABLE swimmers (
  id    smallint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name  text NOT NULL UNIQUE,
  -- The four-digit code says who is talking. It is attribution, not security.
  code  text NOT NULL UNIQUE CHECK (code ~ '^[0-9]{4}$')
);

CREATE TABLE swims (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  swimmer_id  smallint NOT NULL REFERENCES swimmers (id),
  -- A calendar date in the swimmers' own time zone. Not a timestamp.
  swim_date   date NOT NULL,
  -- Yards are canonical and whole. The upper bound catches a slipped digit.
  yards       integer NOT NULL CHECK (yards BETWEEN 1 AND 30000),
  -- What the swimmer actually typed, kept beside the canonical number.
  raw_phrase  text NOT NULL,
  logged_at   timestamptz NOT NULL DEFAULT now()
);

-- Every read asks for one swimmer's swims in a range of dates.
CREATE INDEX swims_by_swimmer_and_date ON swims (swimmer_id, swim_date);
