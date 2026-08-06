-- Note parity fields
ALTER TABLE notes ADD COLUMN is_archived BOOLEAN DEFAULT FALSE NOT NULL;
ALTER TABLE notes ADD COLUMN is_pinned BOOLEAN DEFAULT FALSE NOT NULL;
ALTER TABLE notes ADD COLUMN is_favorite BOOLEAN DEFAULT FALSE NOT NULL;
ALTER TABLE notes ADD COLUMN tags TEXT;

-- Journal parity fields and constraint relaxation
ALTER TABLE journals DROP CONSTRAINT unique_user_entry_date;
ALTER TABLE journals ADD COLUMN title VARCHAR(255);
ALTER TABLE journals ADD COLUMN is_archived BOOLEAN DEFAULT FALSE NOT NULL;
ALTER TABLE journals ADD COLUMN tags TEXT;

-- Timetable Collections
CREATE TABLE timetables (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    color VARCHAR(50) NOT NULL,
    icon VARCHAR(50),
    is_archived BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Timetable Activity Items
CREATE TABLE timetable_activities (
    id UUID PRIMARY KEY,
    timetable_id UUID NOT NULL REFERENCES timetables(id) ON DELETE CASCADE,
    day_of_week INT NOT NULL, -- 1=Monday to 7=Sunday
    title VARCHAR(255) NOT NULL,
    start_time VARCHAR(10) NOT NULL, -- HH:mm
    end_time VARCHAR(10) NOT NULL, -- HH:mm
    location VARCHAR(255),
    notes TEXT,
    color VARCHAR(50) NOT NULL,
    repeat_settings VARCHAR(100),
    reminder_offset INT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Weekly default schedules mapping DayOfWeek -> Timetable
CREATE TABLE weekly_schedules (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day_of_week INT NOT NULL,
    timetable_id UUID NOT NULL REFERENCES timetables(id) ON DELETE CASCADE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_user_weekday UNIQUE (user_id, day_of_week)
);

-- Specific single-date overrides (e.g. holiday or temporary swap)
CREATE TABLE timetable_overrides (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    override_date DATE NOT NULL,
    timetable_id UUID REFERENCES timetables(id) ON DELETE SET NULL,
    custom_activities TEXT, -- JSON string representation of activities
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_user_override_date UNIQUE (user_id, override_date)
);
