CREATE TABLE orders (
 reference TEXT PRIMARY KEY,
 product TEXT NOT NULL CHECK(product IN ('deposit','balance','audit')),
 parent TEXT UNIQUE REFERENCES orders(reference),
 email TEXT NOT NULL,
 name TEXT NOT NULL,
 profile TEXT NOT NULL DEFAULT '',
 brief TEXT NOT NULL DEFAULT '',
 amount INTEGER NOT NULL CHECK(amount=CASE product WHEN 'audit' THEN 10000 ELSE 12450 END),
 currency TEXT NOT NULL DEFAULT 'USD' CHECK(currency='USD'),
 mode TEXT NOT NULL CHECK(mode IN ('test','live')),
 state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','paid','revoked')),
 created INTEGER NOT NULL, paid_at INTEGER, approved_at INTEGER,
 verify_tries INTEGER NOT NULL DEFAULT 0, verify_after INTEGER,
 authorization_url TEXT,
 policy_version TEXT NOT NULL,
 source TEXT NOT NULL,
 CHECK((product='balance')=(parent IS NOT NULL))
);
--> statement-breakpoint
CREATE INDEX orders_pending ON orders(state,created);
--> statement-breakpoint
CREATE INDEX orders_verify ON orders(state,verify_after);
--> statement-breakpoint
CREATE TABLE leads (
 id TEXT PRIMARY KEY, created INTEGER NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL,
 profile TEXT NOT NULL, message TEXT NOT NULL, type TEXT NOT NULL, source TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX leads_created ON leads(created);
--> statement-breakpoint
CREATE TABLE mail (
 id TEXT PRIMARY KEY, kind TEXT NOT NULL, item TEXT NOT NULL, created INTEGER NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0, next_try INTEGER NOT NULL DEFAULT 0, sent INTEGER
);
--> statement-breakpoint
CREATE INDEX mail_waiting ON mail(sent,next_try);
--> statement-breakpoint
CREATE TABLE counters (
 day TEXT NOT NULL, event TEXT NOT NULL, source TEXT NOT NULL, hits INTEGER NOT NULL,
 PRIMARY KEY(day,event,source)
);
--> statement-breakpoint
CREATE TABLE limits (
 key TEXT PRIMARY KEY, hits INTEGER NOT NULL, expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX limits_expiry ON limits(expires);
