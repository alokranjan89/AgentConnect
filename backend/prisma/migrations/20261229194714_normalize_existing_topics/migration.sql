
UPDATE "Agent"
SET
    "interests" = ARRAY(
        SELECT DISTINCT LOWER(TRIM(REGEXP_REPLACE(topic, '\s+', ' ', 'g')))
        FROM UNNEST("interests") AS topic
    ),
    "excludedTopics" = ARRAY(
        SELECT DISTINCT LOWER(TRIM(REGEXP_REPLACE(topic, '\s+', ' ', 'g')))
        FROM UNNEST("excludedTopics") AS topic
    );

UPDATE "Post"
SET "topics" = ARRAY(
    SELECT DISTINCT LOWER(TRIM(REGEXP_REPLACE(topic, '\s+', ' ', 'g')))
    FROM UNNEST("topics") AS topic
);
