CREATE TABLE article_totals (
    path TEXT PRIMARY KEY NOT NULL,
    views INTEGER NOT NULL DEFAULT 0,
    likes INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE article_reads (
    path TEXT NOT NULL,
    visitor TEXT NOT NULL,
    read_day TEXT NOT NULL,
    PRIMARY KEY (path, visitor, read_day)
) WITHOUT ROWID;

CREATE TABLE article_likes (
    path TEXT NOT NULL,
    visitor TEXT NOT NULL,
    PRIMARY KEY (path, visitor)
) WITHOUT ROWID;

CREATE TRIGGER count_read AFTER INSERT ON article_reads
BEGIN
    INSERT INTO article_totals (path, views) VALUES (NEW.path, 1)
    ON CONFLICT (path) DO UPDATE SET views = views + 1;
END;

CREATE TRIGGER add_like AFTER INSERT ON article_likes
BEGIN
    INSERT INTO article_totals (path, likes) VALUES (NEW.path, 1)
    ON CONFLICT (path) DO UPDATE SET likes = likes + 1;
END;

CREATE TRIGGER remove_like AFTER DELETE ON article_likes
BEGIN
    UPDATE article_totals SET likes = likes - 1 WHERE path = OLD.path;
END;
