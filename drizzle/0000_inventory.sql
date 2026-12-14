CREATE TABLE inventory_versions (
  revision INTEGER PRIMARY KEY,
  owner TEXT NOT NULL,
  provisional INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  pieces INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE inventory_parts (
  revision INTEGER NOT NULL,
  ordinal INTEGER NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY (revision, ordinal)
);
