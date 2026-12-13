-- The clinic owner role is gone: the doctor looks after the settings now. Removing the login also removes its staff entry and sessions.
DELETE FROM "user" WHERE "id" IN (SELECT "user_id" FROM "staff" WHERE "role" = 'admin');
