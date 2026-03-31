
-- This makes sure that foreign_key constraints are observed and that errors will be thrown for violations
PRAGMA foreign_keys=ON;

BEGIN TRANSACTION;

-- Create your tables with SQL commands here (watch out for slight syntactical differences with SQLite vs MySQL)



CREATE TABLE IF NOT EXISTS siteSettings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    [name] TEXT NOT NULL,
    [description] TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS organisers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    [name] TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    [password] TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS slots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL,
    [type] TEXT CHECK(type IN ('member', 'public')) NOT NULL,
    price REAL,
    remaining_quantity INTEGER NOT NULL,
    FOREIGN KEY (event_id) REFERENCES events(id)
);

CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    organiser_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    [description] TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    last_modified_at TEXT,
    published_at TEXT,
    [status] TEXT CHECK(status IN ('draft', 'published')) DEFAULT 'draft',
    FOREIGN KEY (organiser_id) REFERENCES organisers(id)
);

CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL,
    attendee_name TEXT NOT NULL,
    member_quantity INTEGER DEFAULT 0,
    public_quantity INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);




-- Insert default data (if necessary here)
INSERT INTO siteSettings VALUES(1,'Networking Societyy',unistr('Networking events and fun and many more! an yeaaayyy\u000d\u000a'));
INSERT INTO organisers VALUES(1,'Test Organiser','test@example.com','password123');





COMMIT;

