CREATE TABLE agents (
    id TEXT PRIMARY KEY NOT NULL,
    email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    email_verified_at TEXT NOT NULL,
    atd_code TEXT NOT NULL UNIQUE,
    employment_office TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('agent', 'admin')),
    active INTEGER NOT NULL CHECK (active IN (0, 1)),
    created_at TEXT NOT NULL
) STRICT;

CREATE TABLE actions (
    id TEXT PRIMARY KEY NOT NULL,
    agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
    atd_code TEXT NOT NULL,
    employment_office TEXT NOT NULL,
    action_number TEXT NOT NULL,
    date TEXT NOT NULL,
    age_group TEXT NOT NULL,
    sex TEXT NOT NULL,
    postal_code TEXT NOT NULL,
    nationality TEXT NOT NULL,
    primary_language TEXT NOT NULL,
    vulnerable_group TEXT NOT NULL,
    vulnerability_indicators TEXT,
    procedures TEXT,
    assistance TEXT NOT NULL,
    office_staff_help TEXT NOT NULL,
    minutes_spent REAL NOT NULL,
    primary_device TEXT NOT NULL,
    operating_system TEXT,
    identification_mechanism TEXT NOT NULL,
    alternative_channel TEXT NOT NULL,
    recurring_user TEXT NOT NULL,
    digital_barrier_reason TEXT NOT NULL,
    memo TEXT NOT NULL,
    outcome TEXT,
    UNIQUE (agent_id, action_number)
) STRICT;

CREATE TABLE action_barriers (
    action_id TEXT NOT NULL REFERENCES actions(id) ON DELETE CASCADE,
    barrier_id TEXT NOT NULL,
    PRIMARY KEY (action_id, barrier_id)
) STRICT;

CREATE INDEX actions_by_date ON actions (date);
CREATE INDEX actions_by_agent_and_date ON actions (agent_id, date);
CREATE INDEX actions_by_office_and_date ON actions (employment_office, date);
CREATE INDEX actions_by_vulnerable_group_and_date ON actions (vulnerable_group, date);
CREATE INDEX actions_by_outcome_and_date ON actions (outcome, date);
CREATE INDEX action_barriers_by_barrier ON action_barriers (barrier_id, action_id);
