const ARTICLE_STATE = `
    SELECT
        COALESCE((SELECT views FROM article_totals WHERE path = ?1), 0) AS views,
        COALESCE((SELECT likes FROM article_totals WHERE path = ?1), 0) AS likes,
        EXISTS(SELECT 1 FROM article_likes WHERE path = ?1 AND visitor = ?2) AS liked
`;
const POST_PATH = /^\/[0-9]{4}\/[0-9]{2}\/[0-9]{2}\/(?:[A-Za-z0-9_.~-]|%[0-9A-Fa-f]{2})+\/$/;
const VISITOR_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export default {
    async fetch(request, env) {
        const origin = request.headers.get("Origin");
        if (origin && origin !== env.SITE_ORIGIN) {
            return new Response(null, { status: 403 });
        }

        const headers = {
            "Access-Control-Allow-Origin": env.SITE_ORIGIN,
            "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type",
            "Cache-Control": "no-store",
            "Vary": "Origin"
        };
        const json = (body, status = 200) => Response.json(body, { status, headers });
        if (request.method === "OPTIONS") {
            return new Response(null, { status: 204, headers });
        }

        const route = new URL(request.url).pathname;
        if (request.method === "GET" && route === "/stats") {
            const { results } = await env.DB.prepare("SELECT path, views, likes FROM article_totals").all();
            return json({ articles: results });
        }

        const visiting = request.method === "POST" && route === "/article";
        const voting = request.method === "PUT" && route === "/like";
        if (!visiting && !voting) {
            return json({ error: "Not found" }, 404);
        }

        const payload = await request.json().catch(() => null);
        const { path, visitor, read, liked } = payload ?? {};
        const post = typeof path === "string" && path.length <= 240 && POST_PATH.test(path);
        if ((!post && path !== "/about/" && path !== "/music/") ||
            typeof visitor !== "string" || !VISITOR_ID.test(visitor) ||
            (visiting && typeof read !== "boolean") || (voting && typeof liked !== "boolean")) {
            return json({ error: "Invalid article or visitor" }, 400);
        }

        const state = env.DB.prepare(ARTICLE_STATE).bind(path, visitor);
        let change;
        if (visiting && read && post) {
            const day = new Date().toISOString().slice(0, 10);
            change = env.DB.prepare("INSERT OR IGNORE INTO article_reads VALUES (?, ?, ?)").bind(path, visitor, day);
        }
        if (voting) {
            const sql = liked
                ? "INSERT OR IGNORE INTO article_likes VALUES (?, ?)"
                : "DELETE FROM article_likes WHERE path = ? AND visitor = ?";
            change = env.DB.prepare(sql).bind(path, visitor);
        }

        const result = change
            ? (await env.DB.batch([change, state]))[1].results[0]
            : await state.first();
        return json({ ...result, liked: Boolean(result.liked) });
    }
};
